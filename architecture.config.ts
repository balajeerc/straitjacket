/**
 * Architecture gate thresholds, read by `aube run check:architecture`.
 *
 * What each score means is in `scripts/architecture/`. Each number is a ratchet,
 * like the coverage floor: tighten it as the codebase earns it, never loosen it
 * to get a commit through. The two percentages are starting points rather than
 * measurements — calibrate them on the project once it has real code.
 *
 * `agent_rules/02-coding-guidelines.md` quotes every number here, and
 * `src/driftGuard.test.ts` holds the two in step.
 */
import { type Thresholds } from './scripts/architecture/gate';

export const thresholds: Thresholds = {
  minModules: 20,
  minFolderFit: 30,
  maxPropagationCost: 35,
  maxFanOut: 15,
};
