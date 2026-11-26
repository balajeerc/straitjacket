import { describe, expect, it } from 'vitest';
import { ZodError } from 'zod';

import { toModuleGraph } from './moduleGraph';

function cruised(source: string, ...resolved: string[]): unknown {
  return { source, dependencies: resolved.map((path) => ({ resolved: path })) };
}

describe('toModuleGraph', () => {
  it('keeps only imports between modules the cruise holds', () => {
    const graph = toModuleGraph({
      modules: [
        cruised('src/a.ts', 'src/b.ts', 'node:fs', 'node_modules/zod/index.js'),
        cruised('src/b.ts'),
      ],
    });

    expect(graph.edges).toEqual([{ from: 'src/a.ts', to: 'src/b.ts' }]);
  });

  it('collapses self-imports and repeated imports', () => {
    const graph = toModuleGraph({
      modules: [cruised('src/a.ts', 'src/a.ts', 'src/b.ts', 'src/b.ts'), cruised('src/b.ts')],
    });

    expect(graph.edges).toEqual([{ from: 'src/a.ts', to: 'src/b.ts' }]);
  });

  it('sorts modules by path, and edges by importer then imported', () => {
    const graph = toModuleGraph({
      modules: [
        cruised('src/c.ts', 'src/b.ts', 'src/a.ts'),
        cruised('src/a.ts', 'src/c.ts'),
        cruised('src/b.ts'),
      ],
    });

    expect(graph.modules).toEqual(['src/a.ts', 'src/b.ts', 'src/c.ts']);
    expect(graph.edges).toEqual([
      { from: 'src/a.ts', to: 'src/c.ts' },
      { from: 'src/c.ts', to: 'src/a.ts' },
      { from: 'src/c.ts', to: 'src/b.ts' },
    ]);
  });

  it('rejects anything that is not a cruise result', () => {
    expect(() => toModuleGraph({ summary: {} })).toThrow(ZodError);
  });
});
