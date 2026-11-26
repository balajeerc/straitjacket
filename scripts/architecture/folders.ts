/**
 * The folder view of the module graph.
 *
 * A module's folder is the directory that directly holds it. Nested folders are
 * separate folders: `src/orders/api` and `src/orders` are two, not one. That is
 * the finest split the directory tree makes, and so the one that says most about
 * whether the tree was laid out with the imports in mind.
 */
import { posix } from 'node:path';

import { type Edge, type ModuleGraph } from './moduleGraph';
import { reachableFrom, successorsOf } from './reach';

export function folderOf(module: string): string {
  return posix.dirname(module);
}

/** Every import from one folder into another. */
export interface FolderLink {
  readonly from: string;
  readonly to: string;
  readonly edges: readonly Edge[];
}

/** The imports that cross a folder line, grouped by folder pair, busiest pair first. */
export function folderLinks(graph: ModuleGraph): FolderLink[] {
  const links = new Map<string, FolderLink>();

  for (const edge of graph.edges.filter((each) => folderOf(each.from) !== folderOf(each.to))) {
    const from = folderOf(edge.from);
    const to = folderOf(edge.to);
    const key = `${from}\n${to}`;

    links.set(key, { from, to, edges: [...(links.get(key)?.edges ?? []), edge] });
  }

  return [...links.values()].sort(
    (a, b) =>
      b.edges.length - a.edges.length || a.from.localeCompare(b.from) || a.to.localeCompare(b.to)
  );
}

/**
 * Groups of folders that import each other, directly or round a longer loop.
 *
 * No module-level cycle is needed for one of these: `a/x` → `b/y` and `b/z` →
 * `a/w` is a folder cycle between four modules that never form a loop. It means
 * neither folder can be understood, moved or extracted without the other.
 */
export function folderCycles(links: readonly FolderLink[]): string[][] {
  const successors = successorsOf(links);
  const folders = [...new Set(links.flatMap((link) => [link.from, link.to]))].sort((a, b) =>
    a.localeCompare(b)
  );
  const reaches = folders.map((folder) => ({ folder, reach: reachableFrom(successors, folder) }));

  return reaches.flatMap(({ folder, reach }) => {
    const cycle = reaches
      .filter((other) => reach.has(other.folder) && other.reach.has(folder))
      .map((other) => other.folder);

    // Every member finds the same cycle; only its first member reports it.
    return cycle.length > 1 && cycle[0] === folder ? [cycle] : [];
  });
}
