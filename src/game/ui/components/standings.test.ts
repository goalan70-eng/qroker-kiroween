import { describe, expect, it } from 'vitest';
import { byStanding } from './standings';

describe('byStanding', () => {
  const rows = [
    { id: 'P0', total: 3 },
    { id: 'P1', total: 9 },
    { id: 'P2', total: 3 },
    { id: 'P3', total: 5 },
  ];

  it('lists the highest total first and keeps seat order inside a tie', () => {
    expect(byStanding(rows, (row) => row.total).map((row) => row.id)).toEqual(['P1', 'P3', 'P0', 'P2']);
  });

  it('leaves the given rows untouched', () => {
    byStanding(rows, (row) => row.total);
    expect(rows.map((row) => row.id)).toEqual(['P0', 'P1', 'P2', 'P3']);
  });
});
