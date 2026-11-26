/**
 * Every score and finding for one cruise result, computed once. The gate judges
 * it and the report renders it; neither recomputes anything.
 */
import { type Fan, fanOf } from './fan';
import { folderCycles, type FolderLink, folderLinks } from './folders';
import { type MisplacedModule, misplacedModules } from './misplacedModules';
import { type ModuleGraph, toModuleGraph } from './moduleGraph';
import { folderFit, propagationCost } from './scores';

export interface Analysis {
  readonly graph: ModuleGraph;
  readonly folderFit: number;
  readonly propagationCost: number;
  readonly fans: readonly Fan[];
  readonly links: readonly FolderLink[];
  readonly folderCycles: readonly (readonly string[])[];
  readonly misplaced: readonly MisplacedModule[];
}

/**
 * Throws on an empty graph. dependency-cruiser reports "0 modules, no
 * violations" when it cannot parse TypeScript (see `aube-workspace.yaml`), and
 * every score here would read that as a perfectly tidy codebase.
 */
export function analyse(cruiseResult: unknown): Analysis {
  const graph = toModuleGraph(cruiseResult);

  if (graph.modules.length === 0) {
    throw new Error('The cruise result holds no modules, so there is nothing to score.');
  }

  const links = folderLinks(graph);

  return {
    graph,
    folderFit: folderFit(graph),
    propagationCost: propagationCost(graph),
    fans: fanOf(graph),
    links,
    folderCycles: folderCycles(links),
    misplaced: misplacedModules(graph),
  };
}
