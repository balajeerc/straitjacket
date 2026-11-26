/**
 * Builders for small hand-drawn graphs, so a test reads as the picture it
 * checks: `graphOf([['src/a/x.ts', 'src/b/y.ts']])`.
 */
import { type ModuleGraph } from '../moduleGraph';

export type Arrow = readonly [from: string, to: string];

/** Every module named by an arrow, plus any `isolated` ones that import nothing. */
export function graphOf(arrows: readonly Arrow[], isolated: readonly string[] = []): ModuleGraph {
  return {
    modules: [...new Set([...arrows.flat(), ...isolated])].sort((a, b) => a.localeCompare(b)),
    edges: arrows.map(([from, to]) => ({ from, to })),
  };
}

/** The same graph in the shape dependency-cruiser writes. */
export function cruiseResultOf(graph: ModuleGraph): unknown {
  return {
    modules: graph.modules.map((source) => ({
      source,
      dependencies: graph.edges
        .filter((edge) => edge.from === source)
        .map((edge) => ({ resolved: edge.to })),
    })),
  };
}
