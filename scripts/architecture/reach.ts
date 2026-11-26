/**
 * Reachability over a directed graph, shared by the module and folder views.
 *
 * Both graphs are small — one node per module or per folder — so a plain
 * breadth-first walk from every node is fast enough, and far easier to trust
 * than a cleverer algorithm.
 */
import { type Edge } from './moduleGraph';

export type Successors = ReadonlyMap<string, readonly string[]>;

export function successorsOf(edges: readonly Edge[]): Successors {
  const successors = new Map<string, string[]>();

  for (const { from, to } of edges) {
    successors.set(from, [...(successors.get(from) ?? []), to]);
  }

  return successors;
}

/** Every node `start` can reach by following edges, `start` itself included. */
export function reachableFrom(successors: Successors, start: string): ReadonlySet<string> {
  const reached = new Set([start]);
  const queue = [start];

  for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
    for (const successor of successors.get(next) ?? []) {
      if (!reached.has(successor)) {
        reached.add(successor);
        queue.push(successor);
      }
    }
  }

  return reached;
}
