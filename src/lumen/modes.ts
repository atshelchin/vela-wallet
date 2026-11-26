// Colour modes (PROTOCOL §5): bits per cell and the nominal sRGB palette.

export type Rgb = readonly [number, number, number];
export type ModeId = 0 | 1 | 2;

/** Ink and paper, the dark and the light reference colours (§5). */
export const INK: Rgb = [10, 13, 20];
export const PAPER: Rgb = [242, 244, 248];

export interface ColourMode {
  id: ModeId;
  name: string;
  /** bpc: bits per data cell. */
  bitsPerCell: number;
  /** Palette index → nominal colour; 2^bpc entries. */
  palette: readonly Rgb[];
}

export const MODES: readonly ColourMode[] = [
  { id: 0, name: "C2", bitsPerCell: 1, palette: [INK, PAPER] },
  { id: 1, name: "C4", bitsPerCell: 2, palette: [INK, [0, 216, 255], [255, 40, 150], [255, 214, 0]] },
  {
    id: 2,
    name: "C8",
    bitsPerCell: 3,
    // In C8 the bits of the index are (R, G, B): one wrong colour channel is one wrong bit.
    palette: [INK, [44, 80, 255], [26, 222, 96], [0, 220, 255], [255, 52, 76], [250, 52, 220], [255, 214, 10], PAPER],
  },
];

/** True for the modes of version 1 (0, 1, 2). Mode 3 is reserved (§14). */
export function isModeId(value: number): value is ModeId {
  return value === 0 || value === 1 || value === 2;
}

export function bitsPerCell(mode: ModeId): number {
  return MODES[mode]!.bitsPerCell;
}
