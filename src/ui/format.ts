// Names, positions and number formatting shared by the table components.

export const NAMES = ['You', 'Kai', 'Mei', 'Wen'];

/** Where each seat sits from your point of view. */
export const POSITIONS = ['bottom', 'right', 'top', 'left'] as const;

export function fmtPoints(n: number): string {
  const r = Math.round(n * 100) / 100;
  return Number.isInteger(r) ? String(r) : r.toFixed(2).replace(/0$/, '');
}
