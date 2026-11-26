// Raw DEFLATE decompression (RFC 1951) for the payload (PROTOCOL §9.1, §11.3, §11.4).
//
// The rules of a Lumen Code receiver:
//   - the payload is exactly one DEFLATE stream: it ends with the block that has BFINAL = 1, and
//     no byte follows that block (the unused bits of the last byte can have any value);
//   - the output must not become longer than `limit` (the file size F of the descriptor).
// Anything else that RFC 1951 does not allow is also a failure: block type 3, a stored block
// whose LEN and NLEN do not agree, an over-subscribed Huffman code, a code without the
// end-of-block symbol, length symbols 286 and 287, distance symbols 30 and 31, a distance back
// past the start of the output, a repeat of code lengths past their end, a bit sequence that is
// not in a code, and input that ends too early.

// RFC 1951 §3.2.5: base values and extra bits of the length symbols 257 … 285 and the distance
// symbols 0 … 29.
const LENGTH_BASE: readonly number[] = [
  3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258,
];
const LENGTH_EXTRA: readonly number[] = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DISTANCE_BASE: readonly number[] = [
  1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193,
  12289, 16385, 24577,
];
const DISTANCE_EXTRA: readonly number[] = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
// RFC 1951 §3.2.7: the order of the code length code lengths.
const CODE_LENGTH_ORDER: readonly number[] = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const MAX_CODE_BITS = 15;

/** Thrown inside this file only; inflate() returns null for it. */
class InflateFailure extends Error {}

/**
 * A canonical Huffman code (RFC 1951 §3.2.2): `counts[len]` codes of each length, and the symbols
 * in code order.
 */
interface HuffmanCode {
  counts: Uint16Array;
  symbols: Uint16Array;
}

/** The code of a list of code lengths (0 = symbol not used). An over-subscribed list is a failure. */
function huffmanCode(lengths: Uint8Array): HuffmanCode {
  const counts = new Uint16Array(MAX_CODE_BITS + 1);
  for (const length of lengths) {
    counts[length]!++;
  }
  counts[0] = 0;
  let left = 1; // codes of the current length that are still free
  for (let length = 1; length <= MAX_CODE_BITS; length++) {
    left = 2 * left - counts[length]!;
    if (left < 0) {
      throw new InflateFailure();
    }
  }
  const offsets = new Uint16Array(MAX_CODE_BITS + 2);
  for (let length = 1; length <= MAX_CODE_BITS; length++) {
    offsets[length + 1] = offsets[length]! + counts[length]!;
  }
  const symbols = new Uint16Array(lengths.length);
  for (let symbol = 0; symbol < lengths.length; symbol++) {
    const length = lengths[symbol]!;
    if (length !== 0) {
      symbols[offsets[length]!++] = symbol;
    }
  }
  return { counts, symbols };
}

let fixedCodes: { literal: HuffmanCode; distance: HuffmanCode } | null = null;

/** The fixed codes of RFC 1951 §3.2.6. */
function fixedHuffmanCodes(): { literal: HuffmanCode; distance: HuffmanCode } {
  if (fixedCodes === null) {
    const lengths = new Uint8Array(288);
    lengths.fill(8, 0, 144);
    lengths.fill(9, 144, 256);
    lengths.fill(7, 256, 280);
    lengths.fill(8, 280, 288);
    fixedCodes = { literal: huffmanCode(lengths), distance: huffmanCode(new Uint8Array(30).fill(5)) };
  }
  return fixedCodes;
}

/** Reads bits least significant first (RFC 1951 §3.1.1). Takes a new byte only when it needs one. */
class BitReader {
  /** Bytes taken from the input. */
  position = 0;
  private buffer = 0;
  private bufferedBits = 0;

  constructor(private readonly data: Uint8Array) {}

  bits(count: number): number {
    while (this.bufferedBits < count) {
      if (this.position >= this.data.length) {
        throw new InflateFailure(); // the input ends too early
      }
      this.buffer |= this.data[this.position++]! << this.bufferedBits;
      this.bufferedBits += 8;
    }
    const value = this.buffer & ((1 << count) - 1);
    this.buffer >>>= count;
    this.bufferedBits -= count;
    return value;
  }

  /** Drops the rest of the current byte (before a stored block). */
  alignToByte(): void {
    this.buffer = 0;
    this.bufferedBits = 0;
  }

  /** The next byte of the input, after alignToByte(). */
  byte(): number {
    if (this.position >= this.data.length) {
      throw new InflateFailure();
    }
    return this.data[this.position++]!;
  }

  /** One symbol of `code`, read one bit at a time (Huffman codes start with the most significant bit). */
  symbol(code: HuffmanCode): number {
    let value = 0; // the bits read so far
    let first = 0; // the first code of the current length
    let index = 0; // the index in code.symbols of the first code of the current length
    for (let length = 1; length <= MAX_CODE_BITS; length++) {
      value |= this.bits(1);
      const count = code.counts[length]!;
      if (value - first < count) {
        return code.symbols[index + value - first]!;
      }
      index += count;
      first = (first + count) << 1;
      value <<= 1;
    }
    throw new InflateFailure(); // not a code of this code
  }
}

/** Output with a hard limit. */
class Output {
  bytes: Uint8Array;
  length = 0;

  constructor(
    private readonly limit: number,
    initialSize: number,
  ) {
    this.bytes = new Uint8Array(Math.min(limit, initialSize));
  }

  reserve(count: number): void {
    if (this.length + count > this.limit) {
      throw new InflateFailure(); // longer than the file size (§11.3)
    }
    if (this.length + count > this.bytes.length) {
      const bigger = new Uint8Array(Math.min(this.limit, Math.max(this.length + count, 2 * this.bytes.length)));
      bigger.set(this.bytes.subarray(0, this.length));
      this.bytes = bigger;
    }
  }
}

/**
 * Decompresses one raw DEFLATE stream. Returns the output, or null if `data` is not exactly one
 * correct stream or the output would be longer than `limit` bytes.
 */
export function inflate(data: Uint8Array, limit: number): Uint8Array | null {
  if (!Number.isInteger(limit) || limit < 0) {
    throw new RangeError("the output limit is a non-negative integer");
  }
  const input = new BitReader(data);
  const output = new Output(limit, Math.max(1024, 4 * data.length));
  try {
    let isFinal = 0;
    while (isFinal === 0) {
      isFinal = input.bits(1);
      const type = input.bits(2);
      if (type === 0) {
        storedBlock(input, output);
      } else if (type === 1) {
        const { literal, distance } = fixedHuffmanCodes();
        huffmanBlock(input, output, literal, distance);
      } else if (type === 2) {
        const { literal, distance } = dynamicCodes(input);
        huffmanBlock(input, output, literal, distance);
      } else {
        throw new InflateFailure(); // block type 3 is reserved
      }
    }
    if (input.position !== data.length) {
      return null; // a byte follows the final block (§9.1)
    }
  } catch (error) {
    if (error instanceof InflateFailure) {
      return null;
    }
    throw error;
  }
  return output.bytes.slice(0, output.length);
}

/** RFC 1951 §3.2.4: LEN, NLEN (one's complement of LEN), then LEN bytes. */
function storedBlock(input: BitReader, output: Output): void {
  input.alignToByte();
  const length = input.byte() | (input.byte() << 8);
  const complement = input.byte() | (input.byte() << 8);
  if (complement !== (~length & 0xffff)) {
    throw new InflateFailure();
  }
  output.reserve(length);
  for (let i = 0; i < length; i++) {
    output.bytes[output.length++] = input.byte();
  }
}

/** RFC 1951 §3.2.7: the literal/length and distance codes of a dynamic block. */
function dynamicCodes(input: BitReader): { literal: HuffmanCode; distance: HuffmanCode } {
  const literalCount = input.bits(5) + 257;
  const distanceCount = input.bits(5) + 1;
  const codeLengthCount = input.bits(4) + 4;
  if (literalCount > 286 || distanceCount > 30) {
    throw new InflateFailure();
  }
  const codeLengthLengths = new Uint8Array(19);
  for (let i = 0; i < codeLengthCount; i++) {
    codeLengthLengths[CODE_LENGTH_ORDER[i]!] = input.bits(3);
  }
  const codeLengthCode = huffmanCode(codeLengthLengths);

  const total = literalCount + distanceCount;
  const lengths = new Uint8Array(total);
  let i = 0;
  while (i < total) {
    const symbol = input.symbol(codeLengthCode);
    if (symbol < 16) {
      lengths[i++] = symbol;
      continue;
    }
    let repeated = 0;
    let times: number;
    if (symbol === 16) {
      if (i === 0) {
        throw new InflateFailure(); // nothing to repeat
      }
      repeated = lengths[i - 1]!;
      times = 3 + input.bits(2);
    } else if (symbol === 17) {
      times = 3 + input.bits(3);
    } else {
      times = 11 + input.bits(7);
    }
    if (i + times > total) {
      throw new InflateFailure();
    }
    lengths.fill(repeated, i, i + times);
    i += times;
  }
  if (lengths[256] === 0) {
    throw new InflateFailure(); // no end-of-block code
  }
  return {
    literal: huffmanCode(lengths.subarray(0, literalCount)),
    distance: huffmanCode(lengths.subarray(literalCount)),
  };
}

/** RFC 1951 §3.2.5: literals, end of block, and (length, distance) pairs. */
function huffmanBlock(input: BitReader, output: Output, literal: HuffmanCode, distance: HuffmanCode): void {
  for (;;) {
    const symbol = input.symbol(literal);
    if (symbol < 256) {
      output.reserve(1);
      output.bytes[output.length++] = symbol;
      continue;
    }
    if (symbol === 256) {
      return; // end of block
    }
    const lengthIndex = symbol - 257;
    if (lengthIndex >= 29) {
      throw new InflateFailure(); // symbols 286 and 287 do not occur in a correct stream
    }
    const length = LENGTH_BASE[lengthIndex]! + input.bits(LENGTH_EXTRA[lengthIndex]!);
    const distanceIndex = input.symbol(distance);
    if (distanceIndex >= 30) {
      throw new InflateFailure();
    }
    const back = DISTANCE_BASE[distanceIndex]! + input.bits(DISTANCE_EXTRA[distanceIndex]!);
    if (back > output.length) {
      throw new InflateFailure(); // before the start of the output
    }
    output.reserve(length);
    for (let k = 0; k < length; k++) {
      output.bytes[output.length] = output.bytes[output.length - back]!;
      output.length++;
    }
  }
}
