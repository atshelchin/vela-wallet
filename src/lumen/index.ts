// Lumen Code v1 (PROTOCOL.md of lumen-code): a one-way screen → camera file transfer.
// The public surface of src/lumen. Each file implements the sections named at its top.

export { Sender, chooseCodeword, ECC_PERCENT } from "./sender.ts";
export type { EccLevel, SenderFrame, SenderOptions } from "./sender.ts";
export { FrameRenderer, renderFrame, frameImageSize, cellStyle, DEFAULT_QUIET_CELLS } from "./render.ts";
export { Receiver, REFERENCE_LIMITS } from "./receiver.ts";
export type { FinishResult, FrameReport, PacketAction, ReceivedFile, ReceiverLimits, TransferProgress, TransferState } from "./receiver.ts";
export { scanCellGrid } from "./scanned-frame.ts";
export { scanImage } from "./scanner.ts";
export type { ScanOptions, ScanResult, ScanStage, ScanStats } from "./scanner.ts";
export type { ScannedFrame } from "./scanned-frame.ts";
export { decodeFramePackets } from "./codeword-decoder.ts";
export { decodeHeaderBits, encodeHeaderBits, headerDerived, isValidHeader } from "./header.ts";
export type { FrameHeader, HeaderDefect, HeaderDerived } from "./header.ts";
export { gridLayout, dataCellCount, HEADER_BITS, HEADER_COPIES, CELL_DATA, CELL_FIXED, CELL_HEADER, CELL_MARKER } from "./layout.ts";
export type { GridLayout } from "./layout.ts";
export { encodeFrameCells, CELL_INK, CELL_PAPER } from "./frame.ts";
export { MODES, INK, PAPER } from "./modes.ts";
export type { ModeId, Rgb } from "./modes.ts";
export { displayName } from "./descriptor.ts";
