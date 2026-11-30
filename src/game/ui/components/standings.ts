/** Orders score rows for display: highest total first. Equal totals keep their given (seat) order. */
export function byStanding<T>(rows: readonly T[], totalOf: (row: T) => number): T[] {
  return [...rows].sort((a, b) => totalOf(b) - totalOf(a));
}
