// Vendored from signthis.dev src/core/index.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Public surface of the SignThis core: the recipe evaluator and its primitives, the request and the answer.

export { evaluate, MAX_LEVELS, MAX_STEPS, type StepObserver } from "./evaluate.ts";
export { analyse, challengeFingerprint, type Analysis } from "./analyse.ts";
export type {
  CallView,
  FieldView,
  Finding,
  LeafView,
  ListView,
  NameSource,
  NameView,
  NetworkView,
  RecipeView,
  StepView,
  TokenView,
  ValueView,
} from "./view-types.ts";
export { formatUnits } from "./units.ts";
export { KNOWN_NETWORKS, KNOWN_TOKENS, knownNetwork, knownToken, type KnownCoin, type KnownNetwork, type KnownToken } from "./known.ts";
export {
  claimMismatches,
  figureReadings,
  isKnownSymbol,
  KNOWN_SYMBOLS,
  readClaim,
  symbolAgrees,
  type ClaimMismatch,
  type ClaimText,
  type SignedTokens,
  type TokenAmount,
} from "./claims.ts";
export { RecipeError, type RecipeErrorCode } from "./errors.ts";
export { keccak256 } from "./keccak256.ts";
export { sha256 } from "./sha256.ts";
export { abiEncode, abiEncodePacked, functionSelector, type AbiValue, type PackedItem } from "./abi-encode.ts";
export { parseAbiType, parseFunctionSignature, formatAbiType, type AbiType } from "./abi-types.ts";
export {
  encodeType,
  typeHash,
  hashStruct,
  eip712Preimage,
  eip712Digest,
  parseEip712Types,
  type Eip712Schema,
} from "./eip712.ts";
export { bytesToHex, concatBytes, hexToBytes, utf8Encode } from "./bytes.ts";
export { findDuplicateKey } from "./json-keys.ts";
export {
  prepare,
  RequestError,
  createAnswer,
  getAnswer,
  errorAnswer,
  encodeAnswer,
  userId,
  ANSWER_CODES,
  MAX_REQUEST_BYTES,
  type AnswerCode,
  type Attachment,
  type CreateResult,
  type CredentialRef,
  type GetResult,
  type Hint,
  type Method,
  type Prepared,
  type RequestErrorCode,
  type RequestRef,
  type Route,
  type Signer,
} from "./request.ts";
