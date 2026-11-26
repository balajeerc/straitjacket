/**
 * The architecture report, as markdown an agent can read straight off stdout.
 *
 * The short form — scores and breaches — is what the commit gate prints. The
 * full form adds the evidence behind them: every cross-folder import, the fan
 * outliers and the modules that look misplaced. Each section opens with one
 * line saying what to do with it.
 */
import { type Analysis } from './analysis';
import { type Fan, highest, instability } from './fan';
import { type FolderLink } from './folders';
import { percent, scoresAreGated, type Thresholds } from './gate';
import { type MisplacedModule } from './misplacedModules';

const OUTLIERS = 5;

function code(text: string): string {
  return `\`${text}\``;
}

function row(cells: readonly string[]): string {
  return `| ${cells.join(' | ')} |`;
}

function table(header: readonly string[], rows: readonly (readonly string[])[]): string[] {
  return [row(header), row(header.map(() => '---')), ...rows.map(row)];
}

function percentage(value: number): string {
  return `${String(value)}%`;
}

function scoreRows(analysis: Analysis, thresholds: Thresholds): string[][] {
  const [busiest] = highest(analysis.fans, 'fanOut', 1);
  const gatedFrom = `from ${String(thresholds.minModules)} modules`;

  return [
    ['Modules', String(analysis.graph.modules.length), 'none'],
    [
      'Folder fit',
      percentage(percent(analysis.folderFit)),
      `at least ${percentage(thresholds.minFolderFit)}, ${gatedFrom}`,
    ],
    [
      'Propagation cost',
      percentage(percent(analysis.propagationCost)),
      `at most ${percentage(thresholds.maxPropagationCost)}, ${gatedFrom}`,
    ],
    [
      'Highest fan-out',
      busiest === undefined ? '0' : `${String(busiest.fanOut)}, ${code(busiest.module)}`,
      `at most ${String(thresholds.maxFanOut)}`,
    ],
    ['Folder cycles', String(analysis.folderCycles.length), 'none allowed'],
  ];
}

function scoresSection(analysis: Analysis, thresholds: Thresholds): string {
  const notGated =
    'Folder fit and propagation cost are not gated below ' +
    `${String(thresholds.minModules)} modules; ` +
    `this graph has ${String(analysis.graph.modules.length)}.`;

  return [
    '## Scores',
    '',
    ...table(['Score', 'Value', 'Gate'], scoreRows(analysis, thresholds)),
    ...(scoresAreGated(analysis, thresholds) ? [] : ['', notGated]),
  ].join('\n');
}

function breachesSection(breaches: readonly string[]): string {
  return [
    '## Breaches',
    '',
    ...(breaches.length === 0 ? ['None.'] : breaches.map((b) => `- ${b}`)),
  ].join('\n');
}

function linksSection(links: readonly FolderLink[]): string {
  const lines = links.flatMap((link) => [
    `- ${code(link.from)} → ${code(link.to)} (${String(link.edges.length)})`,
    ...link.edges.map((edge) => `  - ${code(edge.from)} → ${code(edge.to)}`),
  ]);

  return [
    '## Cross-folder imports',
    '',
    'The evidence for a move: a folder pair with many imports may be one folder, or want a boundary rule.',
    '',
    ...(lines.length === 0 ? ['None: every import stays inside its folder.'] : lines),
  ].join('\n');
}

function fanTable(title: string, fans: readonly Fan[]): string[] {
  return [
    `${title}:`,
    '',
    ...table(
      ['Module', 'Fan-in', 'Fan-out', 'Instability'],
      fans.map((fan) => [
        code(fan.module),
        String(fan.fanIn),
        String(fan.fanOut),
        instability(fan).toFixed(2),
      ])
    ),
  ];
}

function fanSection(fans: readonly Fan[]): string {
  return [
    '## Fan-in and fan-out',
    '',
    'High fan-out may be a god module to split. High fan-in with high instability is a fragile hub.',
    '',
    ...fanTable('Highest fan-out', highest(fans, 'fanOut', OUTLIERS)),
    '',
    ...fanTable('Highest fan-in', highest(fans, 'fanIn', OUTLIERS)),
  ].join('\n');
}

function misplacedSection(misplaced: readonly MisplacedModule[]): string {
  const lines = misplaced.map(
    (entry) =>
      `- ${code(entry.module)}: ${String(entry.candidateFolderLinks)} links to ` +
      `${code(entry.candidateFolder)}, ${String(entry.ownFolderLinks)} in its own folder.`
  );

  return [
    '## Possibly misplaced modules',
    '',
    'Each talks to another folder more than to its own. Move it there, unless it wires the app together.',
    '',
    ...(lines.length === 0 ? ['None.'] : lines),
  ].join('\n');
}

export interface ReportInput {
  readonly analysis: Analysis;
  readonly thresholds: Thresholds;
  readonly breaches: readonly string[];
}

export function renderReport(input: ReportInput, full: boolean): string {
  const sections = [
    '# Architecture report',
    scoresSection(input.analysis, input.thresholds),
    breachesSection(input.breaches),
    ...(full
      ? [
          linksSection(input.analysis.links),
          fanSection(input.analysis.fans),
          misplacedSection(input.analysis.misplaced),
        ]
      : []),
  ];

  return `${sections.join('\n\n')}\n`;
}
