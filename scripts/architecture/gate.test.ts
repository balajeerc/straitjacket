import { describe, expect, it } from 'vitest';

import { passingAnalysis, THRESHOLDS } from './__fixtures__/analyses';
import { breaches, percent, scoresAreGated } from './gate';

const SMALL = { modules: ['src/a.ts', 'src/b.ts', 'src/c.ts'], edges: [] };

describe('percent', () => {
  it('rounds a fraction to the nearest whole percent', () => {
    expect([0.296, 0.304, 0.305, -0.12].map(percent)).toEqual([30, 30, 31, -12]);
  });
});

describe('scoresAreGated', () => {
  it('gates from exactly the minimum number of modules', () => {
    expect(scoresAreGated(passingAnalysis(), THRESHOLDS)).toBe(true);
  });

  it('does not gate a graph one module short', () => {
    expect(scoresAreGated(passingAnalysis({ graph: SMALL }), THRESHOLDS)).toBe(false);
  });
});

describe('breaches', () => {
  it('finds none in a passing analysis', () => {
    expect(breaches(passingAnalysis(), THRESHOLDS)).toEqual([]);
  });

  it('reports folder fit below the floor, with both numbers', () => {
    expect(breaches(passingAnalysis({ folderFit: 0.29 }), THRESHOLDS)).toEqual([
      'Folder fit is 29%, below the 30% floor.',
    ]);
  });

  it('passes folder fit that rounds to the floor', () => {
    expect(breaches(passingAnalysis({ folderFit: 0.296 }), THRESHOLDS)).toEqual([]);
  });

  it('reports propagation cost above the ceiling, with both numbers', () => {
    expect(breaches(passingAnalysis({ propagationCost: 0.36 }), THRESHOLDS)).toEqual([
      'Propagation cost is 36%, above the 35% ceiling.',
    ]);
  });

  it('passes propagation cost at the ceiling', () => {
    expect(breaches(passingAnalysis({ propagationCost: 0.35 }), THRESHOLDS)).toEqual([]);
  });

  it('does not gate either score below the minimum number of modules', () => {
    const analysis = passingAnalysis({ graph: SMALL, folderFit: 0, propagationCost: 1 });

    expect(breaches(analysis, THRESHOLDS)).toEqual([]);
  });

  it('reports each module importing more than the ceiling, at any size', () => {
    const analysis = passingAnalysis({
      graph: SMALL,
      fans: [
        { module: 'src/a.ts', fanIn: 0, fanOut: 3 },
        { module: 'src/b.ts', fanIn: 0, fanOut: 4 },
      ],
    });

    expect(breaches(analysis, THRESHOLDS)).toEqual([
      '`src/b.ts` imports 4 modules, above the 3 ceiling.',
    ]);
  });

  it('reports each folder cycle, at any size', () => {
    const analysis = passingAnalysis({ graph: SMALL, folderCycles: [['src/a', 'src/b']] });

    expect(breaches(analysis, THRESHOLDS)).toEqual([
      'Folders import each other: `src/a`, `src/b`.',
    ]);
  });

  it('lists breaches in the order the report lists the scores', () => {
    const analysis = passingAnalysis({
      folderFit: 0,
      propagationCost: 1,
      fans: [{ module: 'src/a.ts', fanIn: 0, fanOut: 9 }],
      folderCycles: [['src/a', 'src/b']],
    });

    expect(breaches(analysis, THRESHOLDS).map((breach) => breach.split(' ')[0])).toEqual([
      'Folder',
      'Propagation',
      '`src/a.ts`',
      'Folders',
    ]);
  });
});
