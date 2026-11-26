/**
 * The module graph, read out of dependency-cruiser's JSON output.
 *
 * Only the two fields every score needs are parsed: each module's path, and the
 * resolved path of each thing it imports. An import of something that is not
 * itself a module in the cruise — a package, a Node built-in, a file the cruise
 * excluded — is dropped, so every edge joins two modules this project owns.
 */
import { z } from 'zod';

export interface Edge {
  readonly from: string;
  readonly to: string;
}

export interface ModuleGraph {
  readonly modules: readonly string[];
  readonly edges: readonly Edge[];
}

const CruiseResult = z.object({
  modules: z.array(
    z.object({
      source: z.string(),
      dependencies: z.array(z.object({ resolved: z.string() })),
    })
  ),
});

function byPath(a: string, b: string): number {
  return a.localeCompare(b);
}

/**
 * Parse a cruise result into a graph of the modules it holds.
 *
 * Self-imports and repeated imports collapse: a score counts which modules
 * depend on which, not how many import statements say so.
 */
export function toModuleGraph(cruiseResult: unknown): ModuleGraph {
  const { modules } = CruiseResult.parse(cruiseResult);
  const known = new Set(modules.map((module) => module.source));
  const edges = new Map<string, Edge>();

  for (const module of modules) {
    for (const { resolved } of module.dependencies) {
      if (resolved !== module.source && known.has(resolved)) {
        edges.set(`${module.source}\n${resolved}`, { from: module.source, to: resolved });
      }
    }
  }

  return {
    modules: [...known].sort(byPath),
    edges: [...edges.values()].sort((a, b) => byPath(a.from, b.from) || byPath(a.to, b.to)),
  };
}
