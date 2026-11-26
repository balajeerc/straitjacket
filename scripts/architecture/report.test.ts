import { describe, expect, it } from 'vitest';

import { passingAnalysis, THRESHOLDS } from './__fixtures__/analyses';
import { type Analysis } from './analysis';
import { renderReport } from './report';

function render(analysis: Analysis, full = true, breaches: string[] = []): string {
  return renderReport({ analysis, thresholds: THRESHOLDS, breaches }, full);
}

function lines(report: string): string[] {
  return report.split('\n');
}

describe('renderReport', () => {
  it('prints scores and breaches, and holds the evidence back, in the short form', () => {
    const headings = lines(render(passingAnalysis(), false)).filter((line) => line.startsWith('#'));

    expect(headings).toEqual(['# Architecture report', '## Scores', '## Breaches']);
  });

  it('adds the evidence sections in the full form', () => {
    const headings = lines(render(passingAnalysis())).filter((line) => line.startsWith('#'));

    expect(headings).toEqual([
      '# Architecture report',
      '## Scores',
      '## Breaches',
      '## Cross-folder imports',
      '## Fan-in and fan-out',
      '## Possibly misplaced modules',
    ]);
  });

  it('ends with exactly one newline', () => {
    expect(render(passingAnalysis())).toMatch(/[^\n]\n$/);
  });

  it('prints each score as a whole percentage beside its gate', () => {
    const report = lines(render(passingAnalysis({ folderFit: 0.456, propagationCost: 0.181 })));

    expect(report).toContain('| Modules | 4 | none |');
    expect(report).toContain('| Folder fit | 46% | at least 30%, from 4 modules |');
    expect(report).toContain('| Propagation cost | 18% | at most 35%, from 4 modules |');
    expect(report).toContain('| Folder cycles | 0 | none allowed |');
  });

  it('names the module with the highest fan-out', () => {
    const analysis = passingAnalysis({
      fans: [
        { module: 'src/a.ts', fanIn: 0, fanOut: 2 },
        { module: 'src/b.ts', fanIn: 0, fanOut: 3 },
      ],
    });

    expect(lines(render(analysis))).toContain('| Highest fan-out | 3, `src/b.ts` | at most 3 |');
  });

  it('prints a highest fan-out of 0 when nothing imports anything', () => {
    expect(lines(render(passingAnalysis()))).toContain('| Highest fan-out | 0 | at most 3 |');
  });

  it('counts the folder cycles', () => {
    const analysis = passingAnalysis({
      folderCycles: [
        ['src/a', 'src/b'],
        ['src/c', 'src/d'],
      ],
    });

    expect(lines(render(analysis))).toContain('| Folder cycles | 2 | none allowed |');
  });

  it('says when the two statistics are not gated yet', () => {
    const analysis = passingAnalysis({ graph: { modules: ['src/a.ts'], edges: [] } });

    expect(lines(render(analysis))).toContain(
      'Folder fit and propagation cost are not gated below 4 modules; this graph has 1.'
    );
  });

  it('says nothing about gating once the statistics are gated', () => {
    expect(render(passingAnalysis())).not.toContain('not gated');
  });

  it('lists each breach as a bullet', () => {
    const report = lines(render(passingAnalysis(), false, ['First.', 'Second.']));

    expect(report.slice(report.indexOf('## Breaches'))).toEqual([
      '## Breaches',
      '',
      '- First.',
      '- Second.',
      '',
    ]);
  });

  it('says so when there are no breaches', () => {
    const report = lines(render(passingAnalysis(), false));

    expect(report.slice(report.indexOf('## Breaches'))).toEqual(['## Breaches', '', 'None.', '']);
  });

  it('lists each folder pair with its count, then each import under it', () => {
    const analysis = passingAnalysis({
      links: [
        {
          from: 'src/a',
          to: 'src/b',
          edges: [
            { from: 'src/a/x.ts', to: 'src/b/x.ts' },
            { from: 'src/a/y.ts', to: 'src/b/x.ts' },
          ],
        },
      ],
    });
    const report = lines(render(analysis));
    const start = report.indexOf('- `src/a` → `src/b` (2)');

    expect(report.slice(start, start + 3)).toEqual([
      '- `src/a` → `src/b` (2)',
      '  - `src/a/x.ts` → `src/b/x.ts`',
      '  - `src/a/y.ts` → `src/b/x.ts`',
    ]);
  });

  it('says so when no import crosses a folder line', () => {
    expect(lines(render(passingAnalysis()))).toContain(
      'None: every import stays inside its folder.'
    );
  });

  it('tabulates fan outliers with instability to two places', () => {
    const analysis = passingAnalysis({
      fans: [
        { module: 'src/a.ts', fanIn: 2, fanOut: 1 },
        { module: 'src/b.ts', fanIn: 0, fanOut: 0 },
      ],
    });
    const rows = lines(render(analysis)).filter((line) => line.startsWith('| `'));

    expect(rows).toEqual(['| `src/a.ts` | 2 | 1 | 0.33 |', '| `src/a.ts` | 2 | 1 | 0.33 |']);
  });

  it('caps each fan table at five modules', () => {
    const fans = ['a', 'b', 'c', 'd', 'e', 'f'].map((name) => ({
      module: `src/${name}.ts`,
      fanIn: 1,
      fanOut: 1,
    }));
    const rows = lines(render(passingAnalysis({ fans }))).filter((line) => line.startsWith('| `'));

    expect(rows).toHaveLength(10);
  });

  it('names each misplaced module with the folder that pulls it', () => {
    const analysis = passingAnalysis({
      misplaced: [
        {
          module: 'src/shared/format.ts',
          ownFolderLinks: 0,
          candidateFolder: 'src/orders',
          candidateFolderLinks: 2,
        },
      ],
    });

    expect(lines(render(analysis))).toContain(
      '- `src/shared/format.ts`: 2 links to `src/orders`, 0 in its own folder.'
    );
  });

  it('says so when no module looks misplaced', () => {
    expect(lines(render(passingAnalysis())).at(-2)).toBe('None.');
  });
});

/*
 * The report is the product: an agent reads these exact words. So the whole
 * text is pinned, once per form, on top of the targeted checks above.
 */
describe('renderReport, word for word', () => {
  it('prints the short form of a gated, passing analysis', () => {
    expect(render(passingAnalysis(), false)).toBe(
      [
        '# Architecture report',
        '',
        '## Scores',
        '',
        '| Score | Value | Gate |',
        '| --- | --- | --- |',
        '| Modules | 4 | none |',
        '| Folder fit | 50% | at least 30%, from 4 modules |',
        '| Propagation cost | 30% | at most 35%, from 4 modules |',
        '| Highest fan-out | 0 | at most 3 |',
        '| Folder cycles | 0 | none allowed |',
        '',
        '## Breaches',
        '',
        'None.',
        '',
      ].join('\n')
    );
  });

  it('prints the full form of an ungated analysis with evidence in every section', () => {
    const analysis = passingAnalysis({
      graph: { modules: ['src/a/x.ts', 'src/b/x.ts'], edges: [] },
      fans: [{ module: 'src/a/x.ts', fanIn: 1, fanOut: 2 }],
      links: [{ from: 'src/a', to: 'src/b', edges: [{ from: 'src/a/x.ts', to: 'src/b/x.ts' }] }],
      misplaced: [
        {
          module: 'src/a/x.ts',
          ownFolderLinks: 1,
          candidateFolder: 'src/b',
          candidateFolderLinks: 2,
        },
      ],
    });

    expect(render(analysis, true, ['A breach.'])).toBe(
      [
        '# Architecture report',
        '',
        '## Scores',
        '',
        '| Score | Value | Gate |',
        '| --- | --- | --- |',
        '| Modules | 2 | none |',
        '| Folder fit | 50% | at least 30%, from 4 modules |',
        '| Propagation cost | 30% | at most 35%, from 4 modules |',
        '| Highest fan-out | 2, `src/a/x.ts` | at most 3 |',
        '| Folder cycles | 0 | none allowed |',
        '',
        'Folder fit and propagation cost are not gated below 4 modules; this graph has 2.',
        '',
        '## Breaches',
        '',
        '- A breach.',
        '',
        '## Cross-folder imports',
        '',
        'The evidence for a move: a folder pair with many imports may be one folder, or want a boundary rule.',
        '',
        '- `src/a` → `src/b` (1)',
        '  - `src/a/x.ts` → `src/b/x.ts`',
        '',
        '## Fan-in and fan-out',
        '',
        'High fan-out may be a god module to split. High fan-in with high instability is a fragile hub.',
        '',
        'Highest fan-out:',
        '',
        '| Module | Fan-in | Fan-out | Instability |',
        '| --- | --- | --- | --- |',
        '| `src/a/x.ts` | 1 | 2 | 0.67 |',
        '',
        'Highest fan-in:',
        '',
        '| Module | Fan-in | Fan-out | Instability |',
        '| --- | --- | --- | --- |',
        '| `src/a/x.ts` | 1 | 2 | 0.67 |',
        '',
        '## Possibly misplaced modules',
        '',
        'Each talks to another folder more than to its own. Move it there, unless it wires the app together.',
        '',
        '- `src/a/x.ts`: 2 links to `src/b`, 1 in its own folder.',
        '',
      ].join('\n')
    );
  });
});
