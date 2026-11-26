/**
 * Entry point for `aube run check:architecture` and `report:architecture`.
 *
 * Usage: `depcruise … --output-type json | tsx scripts/architecture/main.ts [--full]`.
 *
 * Reads the cruise result from stdin, prints the report to stdout and exits
 * non-zero when a gate is breached. A piped cruise rather than a file keeps the
 * report working while a module cycle makes depcruise itself exit non-zero;
 * `check:dependency-rules` is what gates that. A cruise that dies prints no
 * JSON, and the parse here fails instead.
 *
 * Only process I/O lives here; everything it calls is tested.
 */
import { readFileSync } from 'node:fs';

import { thresholds } from '../../architecture.config';
import { analyse } from './analysis';
import { breaches } from './gate';
import { renderReport } from './report';

const STDIN = 0;

const cruiseResult: unknown = JSON.parse(readFileSync(STDIN, 'utf8'));
const analysis = analyse(cruiseResult);
const found = breaches(analysis, thresholds);

process.stdout.write(
  renderReport({ analysis, thresholds, breaches: found }, process.argv.includes('--full'))
);
process.exitCode = found.length > 0 ? 1 : 0;
