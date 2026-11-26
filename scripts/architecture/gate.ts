/**
 * The architecture gate: which scores fail `aube run check`, and at what values.
 *
 * - Folder cycles and fan-out are counts, meaningful at any size. They are
 *   always gated.
 * - Folder fit and propagation cost are statistics. On a handful of modules
 *   they swing wildly with one import, so they are gated only from
 *   `minModules` up. Below that they are still reported.
 * - Fractions are compared as whole percentages, the same figure the report
 *   prints, so a breach never shows a value that looks like it passes.
 */
import { type Analysis } from './analysis';

export interface Thresholds {
  /** Folder fit and propagation cost are gated from this many modules up. */
  readonly minModules: number;
  /** Floor for folder fit, in percent. */
  readonly minFolderFit: number;
  /** Ceiling for propagation cost, in percent. */
  readonly maxPropagationCost: number;
  /** Ceiling for the number of this project's modules one module imports. */
  readonly maxFanOut: number;
}

export function percent(fraction: number): number {
  return Math.round(fraction * 100);
}

export function scoresAreGated(analysis: Analysis, thresholds: Thresholds): boolean {
  return analysis.graph.modules.length >= thresholds.minModules;
}

function statisticBreaches(analysis: Analysis, thresholds: Thresholds): string[] {
  const folderFit = percent(analysis.folderFit);
  const propagationCost = percent(analysis.propagationCost);
  const found: string[] = [];

  if (folderFit < thresholds.minFolderFit) {
    found.push(
      `Folder fit is ${String(folderFit)}%, below the ${String(thresholds.minFolderFit)}% floor.`
    );
  }

  if (propagationCost > thresholds.maxPropagationCost) {
    found.push(
      `Propagation cost is ${String(propagationCost)}%, ` +
        `above the ${String(thresholds.maxPropagationCost)}% ceiling.`
    );
  }

  return found;
}

function folderList(cycle: readonly string[]): string {
  return cycle.map((folder) => `\`${folder}\``).join(', ');
}

/** One line per breach, in the order the report lists the scores. Empty means pass. */
export function breaches(analysis: Analysis, thresholds: Thresholds): string[] {
  return [
    ...(scoresAreGated(analysis, thresholds) ? statisticBreaches(analysis, thresholds) : []),
    ...analysis.fans
      .filter((fan) => fan.fanOut > thresholds.maxFanOut)
      .map(
        (fan) =>
          `\`${fan.module}\` imports ${String(fan.fanOut)} modules, ` +
          `above the ${String(thresholds.maxFanOut)} ceiling.`
      ),
    ...analysis.folderCycles.map((cycle) => `Folders import each other: ${folderList(cycle)}.`),
  ];
}
