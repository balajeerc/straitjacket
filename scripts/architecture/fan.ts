/**
 * Fan-in and fan-out: how many of this project's modules import a module, and
 * how many it imports.
 *
 * - High fan-out is a module that knows about too much — often a "god" module,
 *   though a composition root that wires the app together is high by design.
 * - High fan-in is normal for a stable utility. High fan-in on a module that
 *   also imports a lot is a fragile hub: it changes often and everything feels
 *   it.
 */
import { type ModuleGraph } from './moduleGraph';

export interface Fan {
  readonly module: string;
  readonly fanIn: number;
  readonly fanOut: number;
}

/** Every module's fan-in and fan-out, in module order. */
export function fanOf(graph: ModuleGraph): Fan[] {
  return graph.modules.map((module) => ({
    module,
    fanIn: graph.edges.filter((edge) => edge.to === module).length,
    fanOut: graph.edges.filter((edge) => edge.from === module).length,
  }));
}

/**
 * Martin's instability, `fanOut / (fanIn + fanOut)`: 0 for a module that only
 * gets imported, 1 for one that only imports. A module with neither is 0.
 */
export function instability(fan: Fan): number {
  const total = fan.fanIn + fan.fanOut;

  return total === 0 ? 0 : fan.fanOut / total;
}

/** The `count` highest by `measure`, ties in module order. Zeros are not outliers. */
export function highest(fans: readonly Fan[], measure: 'fanIn' | 'fanOut', count: number): Fan[] {
  return fans
    .filter((fan) => fan[measure] > 0)
    .sort((a, b) => b[measure] - a[measure] || a.module.localeCompare(b.module))
    .slice(0, count);
}
