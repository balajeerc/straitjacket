/**
 * An `Analysis` with every score passing, for tests that change one field at a
 * time. Built by hand rather than through `analyse`, so a gate or report test
 * can set a score no small graph would produce.
 */
import { type Analysis } from '../analysis';
import { type Thresholds } from '../gate';

export const THRESHOLDS: Thresholds = {
  minModules: 4,
  minFolderFit: 30,
  maxPropagationCost: 35,
  maxFanOut: 3,
};

const MODULES = ['src/a/x.ts', 'src/a/y.ts', 'src/b/x.ts', 'src/b/y.ts'];

export function passingAnalysis(overrides: Partial<Analysis> = {}): Analysis {
  return {
    graph: { modules: MODULES, edges: [] },
    folderFit: 0.5,
    propagationCost: 0.3,
    fans: MODULES.map((module) => ({ module, fanIn: 0, fanOut: 0 })),
    links: [],
    folderCycles: [],
    misplaced: [],
    ...overrides,
  };
}
