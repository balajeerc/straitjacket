import { describe, expect, it } from 'vitest';

import { cruiseResultOf, graphOf } from './__fixtures__/graphs';
import { analyse } from './analysis';

describe('analyse', () => {
  it('refuses an empty cruise, which would otherwise score as perfectly tidy', () => {
    expect(() => analyse({ modules: [] })).toThrow(/holds no modules/);
  });

  it('scores the graph the cruise result describes', () => {
    const graph = graphOf([
      ['src/a/x.ts', 'src/b/x.ts'],
      ['src/b/x.ts', 'src/a/y.ts'],
    ]);
    const analysis = analyse(cruiseResultOf(graph));

    expect(analysis.graph).toEqual(graph);
    expect(analysis.folderFit).toBe(-0.5);
    expect(analysis.propagationCost).toBeCloseTo(6 / 9, 12);
    expect(analysis.fans.map((fan) => fan.fanOut)).toEqual([1, 0, 1]);
    expect(analysis.links.map((link) => `${link.from}>${link.to}`)).toEqual([
      'src/a>src/b',
      'src/b>src/a',
    ]);
    expect(analysis.folderCycles).toEqual([['src/a', 'src/b']]);
    // Both of `src/b/x.ts`'s links sit in `src/a`.
    expect(analysis.misplaced.map((entry) => entry.module)).toEqual(['src/b/x.ts']);
  });
});
