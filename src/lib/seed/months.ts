import type { MonthTotal } from "../types";

/** Closed months. The bills themselves are in the sample only where a later repair needs them, so the totals are kept apart. */
export const monthTotals: MonthTotal[] = ([
  ["2026-01", 18_460, 2_310],
  ["2026-02", 15_920, 1_640],
  ["2026-03", 13_180, 1_120],
  ["2026-04", 11_640, 1_870],
  ["2026-05", 12_750, 980],
  ["2026-06", 14_380, 2_140],
  ["2026-07", 17_260, 2_690],
  ["2026-08", 15_110, 1_450],
  ["2026-09", 11_930, 1_210],
  ["2026-10", 13_870, 2_260],
  ["2026-11", 16_940, 2_780],
] as const).map(([id, billed, held]) => ({ id, billedCents: billed * 100, heldCents: held * 100 }));
