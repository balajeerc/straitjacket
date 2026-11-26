/**
 * The two whole-graph scores. Both are fractions from the literature, not
 * inventions, so a reader can look up what a value means.
 */
import { folderOf } from './folders';
import { type ModuleGraph } from './moduleGraph';
import { reachableFrom, successorsOf } from './reach';

function increment(counts: Map<string, number>, key: string): void {
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

/**
 * Directed modularity (Newman) of the folder split: the share of imports that
 * stay inside their own folder, minus the share expected if the same imports
 * were wired at random.
 *
 * - 0 means the folders carve the graph no better than chance. A project with
 *   one folder scores exactly 0.
 * - Values above about 0.3 are conventionally read as real structure.
 * - It can go negative: folders that import across more than at random.
 * - A graph with no imports scores 0, not a division by zero.
 */
export function folderFit(graph: ModuleGraph): number {
  const total = graph.edges.length;
  const inside = new Map<string, number>();
  const outgoing = new Map<string, number>();
  const incoming = new Map<string, number>();

  for (const { from, to } of graph.edges) {
    increment(outgoing, folderOf(from));
    increment(incoming, folderOf(to));

    if (folderOf(from) === folderOf(to)) {
      increment(inside, folderOf(from));
    }
  }

  /*
   * A folder with no outgoing import contributes nothing: it holds no import
   * that stays inside it, and its expected share is a product with zero.
   */
  return [...outgoing].reduce(
    (score, [folder, out]) =>
      score + (inside.get(folder) ?? 0) / total - (out * (incoming.get(folder) ?? 0)) / total ** 2,
    0
  );
}

/**
 * Propagation cost (MacCormack, Rusnak and Baldwin): on average, the share of
 * all modules a module can reach through its imports, itself included.
 *
 * - It is the density of the graph's transitive closure. A change to a module
 *   can ripple out to everything that reaches it.
 * - Counting the module itself means the floor is `1 / modules`, which is why
 *   the score is not gated on a small graph.
 */
export function propagationCost(graph: ModuleGraph): number {
  const count = graph.modules.length;

  if (count === 0) {
    return 0;
  }

  const successors = successorsOf(graph.edges);
  const reached = graph.modules.reduce(
    (sum, module) => sum + reachableFrom(successors, module).size,
    0
  );

  return reached / count ** 2;
}
