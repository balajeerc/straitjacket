import { describe, expect, it } from 'vitest';

import { graphOf } from './__fixtures__/graphs';
import { type Fan, fanOf, highest, instability } from './fan';

function fan(module: string, fanIn: number, fanOut: number): Fan {
  return { module, fanIn, fanOut };
}

describe('fanOf', () => {
  it('counts the modules each module imports and is imported by', () => {
    const graph = graphOf(
      [
        ['src/a.ts', 'src/b.ts'],
        ['src/a.ts', 'src/c.ts'],
        ['src/c.ts', 'src/b.ts'],
      ],
      ['src/d.ts']
    );

    expect(fanOf(graph)).toEqual([
      fan('src/a.ts', 0, 2),
      fan('src/b.ts', 2, 0),
      fan('src/c.ts', 1, 1),
      fan('src/d.ts', 0, 0),
    ]);
  });
});

describe('instability', () => {
  it('is the share of a module’s links that are its own imports', () => {
    expect(instability(fan('src/a.ts', 1, 3))).toBe(0.75);
  });

  it('is 0 for a module with no links either way', () => {
    expect(instability(fan('src/a.ts', 0, 0))).toBe(0);
  });
});

describe('highest', () => {
  const fans = [
    fan('src/a.ts', 3, 1),
    fan('src/b.ts', 0, 4),
    fan('src/c.ts', 3, 0),
    fan('src/d.ts', 5, 0),
  ];

  it('ranks by the chosen measure, highest first, ties in module order', () => {
    expect(highest(fans, 'fanIn', 3).map((each) => each.module)).toEqual([
      'src/d.ts',
      'src/a.ts',
      'src/c.ts',
    ]);
  });

  it('returns at most the requested count', () => {
    expect(highest(fans, 'fanIn', 2)).toHaveLength(2);
  });

  it('leaves out modules that score zero', () => {
    expect(highest(fans, 'fanOut', 10).map((each) => each.module)).toEqual([
      'src/b.ts',
      'src/a.ts',
    ]);
  });
});
