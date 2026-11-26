/**
 * Modules that talk to another folder more than to their own.
 *
 * This is feature envy at file level — the "move this" signal, without needing
 * a function call graph. A module's links are the modules it imports plus the
 * modules that import it. When more of them sit in one other folder than in its
 * own, that folder is the candidate home.
 *
 * It is a prompt, not a verdict, so it is reported and never gated. A shared
 * helper with a single consumer is flagged, and moving it is usually right. An
 * entry point that wires everything together is flagged too, and is usually
 * fine where it is.
 */
import { folderOf } from './folders';
import { type ModuleGraph } from './moduleGraph';

export interface MisplacedModule {
  readonly module: string;
  readonly ownFolderLinks: number;
  readonly candidateFolder: string;
  readonly candidateFolderLinks: number;
}

/** A single link to another folder is ordinary use, not a pull. */
const MIN_LINKS = 2;

function linksByFolder(graph: ModuleGraph, module: string): Map<string, number> {
  const counts = new Map<string, number>();

  for (const { from, to } of graph.edges) {
    const other = from === module ? to : from;

    if (from === module || to === module) {
      counts.set(folderOf(other), (counts.get(folderOf(other)) ?? 0) + 1);
    }
  }

  return counts;
}

/** The folder holding most of the module's links, first by name on a tie. */
function strongestFolder(counts: ReadonlyMap<string, number>): [string, number] | undefined {
  return [...counts].sort(([a, aLinks], [b, bLinks]) => bLinks - aLinks || a.localeCompare(b))[0];
}

/*
 * The strongest folder may be the module's own. It is then never flagged: its
 * links cannot outnumber themselves. So the own folder needs no filtering out.
 */
export function misplacedModules(graph: ModuleGraph): MisplacedModule[] {
  return graph.modules.flatMap((module) => {
    const counts = linksByFolder(graph, module);
    const strongest = strongestFolder(counts);

    if (strongest === undefined) {
      return [];
    }

    const [candidateFolder, candidateFolderLinks] = strongest;
    const ownFolderLinks = counts.get(folderOf(module)) ?? 0;

    return candidateFolderLinks >= MIN_LINKS && candidateFolderLinks > ownFolderLinks
      ? [{ module, ownFolderLinks, candidateFolder, candidateFolderLinks }]
      : [];
  });
}
