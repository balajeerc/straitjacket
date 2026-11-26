import { describe, expect, it } from 'vitest';

import { graphOf } from './__fixtures__/graphs';
import { folderFit, propagationCost } from './scores';

describe('folderFit', () => {
  it('is exactly 0 when every module shares one folder', () => {
    expect(
      folderFit(
        graphOf([
          ['src/a.ts', 'src/b.ts'],
          ['src/b.ts', 'src/c.ts'],
        ])
      )
    ).toBe(0);
  });

  it('is 0 for a graph with no imports, rather than a division by zero', () => {
    expect(folderFit(graphOf([], ['src/a/x.ts', 'src/b/x.ts']))).toBe(0);
  });

  it('is 0.5 for two folders whose imports all stay inside them', () => {
    const graph = graphOf([
      ['src/a/x.ts', 'src/a/y.ts'],
      ['src/b/x.ts', 'src/b/y.ts'],
    ]);

    expect(folderFit(graph)).toBe(0.5);
  });

  it('goes negative when every import crosses a folder line', () => {
    const graph = graphOf([
      ['src/a/x.ts', 'src/b/x.ts'],
      ['src/b/y.ts', 'src/a/y.ts'],
    ]);

    expect(folderFit(graph)).toBe(-0.5);
  });

  it('weighs each folder by its imports in and out, not just the ones kept inside', () => {
    // Each folder keeps 1 of 3 imports, against 2/9 expected by chance: 2 × (1/3 − 2/9).
    const graph = graphOf([
      ['src/a/x.ts', 'src/a/y.ts'],
      ['src/b/x.ts', 'src/b/y.ts'],
      ['src/b/y.ts', 'src/a/x.ts'],
    ]);

    expect(folderFit(graph)).toBeCloseTo(2 / 9, 12);
  });
});

describe('propagationCost', () => {
  it('is 0 for an empty graph, rather than a division by zero', () => {
    expect(propagationCost(graphOf([]))).toBe(0);
  });

  it('counts each module as reaching itself', () => {
    expect(propagationCost(graphOf([], ['src/a.ts', 'src/b.ts']))).toBe(0.5);
  });

  it('counts everything downstream of each module along a chain', () => {
    // Reach: a → {a, b, c}, b → {b, c}, c → {c}. Six of nine.
    const graph = graphOf([
      ['src/a.ts', 'src/b.ts'],
      ['src/b.ts', 'src/c.ts'],
    ]);

    expect(propagationCost(graph)).toBeCloseTo(6 / 9, 12);
  });

  it('is 1 when every module reaches every other', () => {
    const graph = graphOf([
      ['src/a.ts', 'src/b.ts'],
      ['src/b.ts', 'src/a.ts'],
    ]);

    expect(propagationCost(graph)).toBe(1);
  });
});
