// The view model of SPEC §4: what the page shows for a recipe.
// Plain JSON (no bigint, no class instances) so a UI can render it without logic of its own.
// Every `display` string already shows invisible characters as code points, e.g. "[U+202E]".

/** Who vouches for a name: "signed" is hashed into the challenge, "page" is worked out by the page, "requester" is a claim. */
export type NameSource = "signed" | "page" | "requester";

/** A name on screen. */
export interface NameView {
  /** The name as displayed. */
  text: string;
  /** Who vouches for it. */
  source: NameSource;
}

/**
 * A network the page knows by its chain id (SPEC §4, TOKENS.md): a page fact. `coin`: the chain's
 * own coin, absent when the page names none for it.
 */
export interface NetworkView {
  name: string;
  coin?: { symbol: string; decimals: number };
}

/** A token the page knows by the chain id and the contract address that are signed: a page fact. */
export interface TokenView {
  /** The contract's own symbol(). */
  symbol: string;
  /** The contract's own decimals(): an amount of it is the integer divided by 10^decimals. */
  decimals: number;
}

/** A slot holding a value: a struct field, an argument, an item, an array element. */
export interface FieldView {
  /** The slot's name, or null when it has none (array elements, unnamed items). */
  name: NameView | null;
  /** Only on `packed` items: the bytes are preceded by their length as a uint256 word. */
  lengthPrefix?: true;
  /** The value in the slot. */
  value: ValueView;
}

export type ValueView = LeafView | ListView | StepView;

/** A single value: a literal of the recipe, or a value the page decoded from calldata. */
export interface LeafView {
  kind: "leaf";
  /** Its ABI type, e.g. "address", "bytes", "uint48". */
  type: string;
  /** Lowercase hex in full (address, bytes, bytesN), decimal (integers), true/false, or text. */
  display: string;
  /** Byte length, for address, bytes and bytesN values. */
  bytes?: number;
  /** The value may hide content the page cannot read (SPEC §4); counted in `RecipeView.opaque`. */
  opaque?: true;
  /** `display` is these bytes read as UTF-8 text (a printable `eip191` message). */
  text?: true;
  /** The value as a UTC time, ISO 8601: a page fact for `validAfter` / `validUntil` of a SafeOp. */
  time?: string;
  /** The page's reading of these bytes as calldata it recognises. */
  decoded?: CallView;
}

/** An array, an ABI tuple or an EIP-712 struct. */
export interface ListView {
  kind: "list";
  /** The type, e.g. "uint256[]", "(address,uint256)", or a struct name such as "Mail". */
  type: string;
  /** The members in order; struct members carry their signed field names. */
  items: FieldView[];
}

/** What every step shows besides its inputs. */
export interface StepBase {
  kind: "step";
  /** The type of the slot the step fills ("bytes" for the challenge itself). */
  type: string;
  /** The step's result: hex, or decimal when it fills a uint256 slot. */
  display: string;
  /** Byte length of the result. */
  bytes: number;
  /** The page's reading of the result as calldata it recognises. */
  decoded?: CallView;
}

/** A step of the recipe with its inputs, mirroring SPEC §3.1. */
export type StepView = StepBase &
  (
    | {
        op: "eip712";
        /** "hash" or "preimage". */
        output: "hash" | "preimage";
        /** The primary type name (signed). */
        primaryType: NameView;
        /** A Safe structure the page recognised by its type (a page fact), if any. */
        shape?: "SafeTx" | "SafeOp";
        /** The EIP712Domain fields present, in canonical order (names signed). */
        domain: FieldView[];
        /** The network the domain's chainId names, when the page knows it (a page fact). */
        network?: NetworkView;
        /** The message as a struct (field names signed). */
        message: ListView;
      }
    | { op: "eip191"; message: ValueView }
    | {
        op: "call";
        /** The function signature: "page" if the page recognises it, else "requester". */
        function: NameView;
        /** The arguments; their names, from `names`, are claims. */
        args: FieldView[];
      }
    | { op: "abi" | "packed"; items: FieldView[] }
    | { op: "keccak256" | "sha256"; data: ValueView }
    | { op: "text"; text: string }
  );

/** Calldata the page recognised by its selector and decoded strictly. Everything in it is a page fact. */
export interface CallView {
  /** The recognised function signature, source "page". */
  function: NameView;
  /** The call changes who controls the account (SPEC §5); a setup call with values the page does not know. */
  dangerous?: true;
  /** A plain-words description by the page; it adds to `args` and never replaces them. */
  summary?: string;
  /**
   * ERC-20 calls only: the token called, when the page knows it at this address on the chain that
   * is signed (the domain of the SafeOp or SafeTx that executes the call). A page fact.
   */
  token?: TokenView;
  /**
   * The decoded arguments, named by the page. For ERC-7579 execute of one call or a delegatecall,
   * the execution read from executionCalldata follows the mode as (to, value, data, operation).
   * For a batch whose argument is its list of calls, the calls are in `entries` and `args` is empty.
   * For the setup calls configure and createSigner (SPEC §5), (x, y, verifiers), the key's coordinates as bytes32.
   */
  args: FieldView[];
  /**
   * Each execution of a batch, in order: (operation, to, value, length, data) for multiSend;
   * (to, value, data) for executeBatch and an ERC-7579 batch; (to, data) for executeBatch(address[],bytes[]).
   */
  entries?: ListView[];
  /** ERC-7579 execute only: the mode's call type and exec type bytes as hex ("0x00"); the exec type is not interpreted. */
  mode?: { callType: string; execType: string };
  /** Account creation read from a SafeOp's initCode (SPEC §5): the factory, its first 20 bytes. */
  creation?: { factory: string };
}

/** A finding the person must see before confirming. */
export interface Finding {
  /** "dangerous": a call that changes who controls the account; "creation": the operation creates the account. */
  kind: "dangerous" | "creation";
  /** The recognised function signature. */
  function: string;
  /** JSON pointer, from `RecipeView.root`, to the CallView it was found in. */
  path: string;
}

/** Everything the page shows for one recipe. */
export interface RecipeView {
  /** The challenge the page built, lowercase hex. */
  challenge: string;
  /** What a person compares with the wallet or an explainer: 8 lowercase hex digits, without "0x". */
  fingerprint: string;
  /** "challenge": the first 4 bytes of the challenge (a hash); "sha256": of SHA-256(challenge) (`text`, top-level `packed`). */
  fingerprintOf: "challenge" | "sha256";
  /** The recipe tree. */
  root: StepView;
  /** How many values are marked opaque. */
  opaque: number;
  /** Dangerous calls and account creation, in display order. */
  findings: Finding[];
}
