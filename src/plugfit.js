/** Published width figures used by the opening measurement. Not a construction proof. */
export const PLUG_WIDTH_M = 1.05664;      // Smyth/Petrie, 41.6 in
export const PLUG_WIDTH_IN = 41.6;
export const PASSAGE_WIDTH_M = 1.03632;   // gallery/passage, 40.8 in
export const PASSAGE_WIDTH_IN = 40.8;
export const UPPER_PLUG_MIN = 1.030;      // Legon
export const UPPER_PLUG_MAX = 1.035;

/**
 * Compare a plug width to a passage width.
 * Positive clearance means the plug is narrower than the passage.
 */
export function clearanceFor(plugWidth, passageWidth) {
  const plug = Number(plugWidth);
  const passage = Number(passageWidth);
  if (!Number.isFinite(plug) || !Number.isFinite(passage)) {
    throw new Error('clearanceFor needs finite widths in metres');
  }
  const clearance = passage - plug;
  return {
    plugWidth: plug,
    passageWidth: passage,
    clearance,
    fits: plug <= passage,
    label: 'width comparison, not proof of construction',
  };
}

export function officialPlugFit() {
  return {
    petrie: clearanceFor(PLUG_WIDTH_M, PASSAGE_WIDTH_M),
    legonMin: clearanceFor(UPPER_PLUG_MIN, PASSAGE_WIDTH_M),
    legonMax: clearanceFor(UPPER_PLUG_MAX, PASSAGE_WIDTH_M),
  };
}
