// The checksums of Lumen Code (PROTOCOL Appendix A.3):
//   CRC-32              polynomial 0x04C11DB7, init 0xFFFFFFFF, reflected, XOR out 0xFFFFFFFF
//   CRC-16/CCITT-FALSE  polynomial 0x1021,     init 0xFFFF,     not reflected, XOR out 0

// CRC-32 is reflected, so the table uses the bit-reversed polynomial 0xEDB88320.
const CRC32_TABLE: Uint32Array = buildCrc32Table();

function buildCrc32Table(): Uint32Array {
  const table = new Uint32Array(256);
  for (let byte = 0; byte < 256; byte++) {
    let crc = byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    table[byte] = crc >>> 0;
  }
  return table;
}

/** CRC-32 of the file (§8.4, §11.3). Check value: crc32("123456789") = 0xCBF43926. */
export function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * CRC-16/CCITT-FALSE of the first `length` bytes (packet CRC, §8.1).
 * Check value: crc16("123456789") = 0x29B1.
 */
export function crc16(bytes: Uint8Array, length: number = bytes.length): number {
  let crc = 0xffff;
  for (let i = 0; i < length; i++) {
    crc ^= bytes[i]! << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

/**
 * CRC-16/CCITT-FALSE of the first `length` entries of a bit sequence (values 0 or 1),
 * one bit at a time, as Appendix A.3 specifies for the frame header (§6.1).
 */
export function crc16Bits(bits: Uint8Array, length: number): number {
  let crc = 0xffff;
  for (let i = 0; i < length; i++) {
    const top = ((crc >>> 15) & 1) ^ bits[i]!;
    crc = (crc << 1) & 0xffff;
    if (top === 1) {
      crc ^= 0x1021;
    }
  }
  return crc;
}
