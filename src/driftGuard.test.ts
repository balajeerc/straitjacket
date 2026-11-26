/**
 * Drift guards.
 *
 * Several rules in `agent_rules/` say "change these two things together", and
 * prose is exactly the kind of instruction that gets followed nine times out of
 * ten. The tenth time nothing fails: the code still compiles, the suite still
 * passes, coverage does not move, and the review sees a diff that looks
 * complete. What is actually wrong is that a variable is undocumented, or the
 * walkthrough an agent reads before touching the code no longer describes the
 * code.
 *
 * These are those rules made mechanical. They assert nothing about behaviour —
 * they assert that the repository still says the same thing about itself in
 * every place it says it.
 *
 * Adding a guard here is the right move whenever a rule is written as "keep X
 * and Y in step".
 */
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';
import { z } from 'zod';

/*
 * Walk up to the directory holding `.git` rather than trusting a fixed number of
 * `..` hops from this file. Tools that sandbox the project — Stryker copies it
 * wholesale before mutating — run this suite from a throwaway copy, and these
 * guards are assertions about the repository, not about the copy.
 */
function findRepoRoot(start: string): string {
  let current = start;

  while (!directoryContains(current, '.git')) {
    const parent = dirname(current);

    if (parent === current) {
      throw new Error(`No .git directory found above ${start}`);
    }

    current = parent;
  }

  return current;
}

function directoryContains(directory: string, entry: string): boolean {
  return readdirSync(directory).includes(entry);
}

const repoRoot = findRepoRoot(fileURLToPath(new URL('.', import.meta.url)));

function read(relativePath: string): string {
  return readFileSync(join(repoRoot, relativePath), 'utf8');
}

/** First capture group of every match, dropping the ones that captured nothing. */
function captures(source: string, pattern: RegExp): string[] {
  return [...source.matchAll(pattern)].map((match) => match[1] ?? '').filter(Boolean);
}

function sorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

/*
 * Commented-out entries count on both sides. `sample.env` comments out anything
 * with a default (`# LOG_LEVEL=info` documents the default without overriding
 * it) and `env.ts` carries a commented example field, so requiring the two to
 * agree on *whether* a key is commented would fail on the template as shipped.
 * Membership is the thing that has to match.
 */
/*
 * Horizontal whitespace only (`[\t ]`, not `\s`). With the `m` flag a `\s*`
 * sitting next to `^` can also match the newline it just anchored to, which is
 * both wrong and the kind of ambiguity that makes a pattern backtrack.
 */
const SCHEMA_KEY = /^[\t ]*(?:\/\/[\t ]*)?([A-Z][\dA-Z_]*)[\t ]*:/gm;
const SAMPLE_KEY = /^[\t ]*(?:#[\t ]*)?([A-Z][\dA-Z_]*)[\t ]*=/gm;

function schemaBody(source: string): string {
  const [, body] = /z\.object\({([\S\s]*?)^}\)/m.exec(source) ?? [];

  if (body === undefined) {
    throw new Error('Could not find the z.object({ ... }) schema body in src/env.ts');
  }

  return body;
}

describe('src/env.ts and sample.env', () => {
  const schemaKeys = sorted(captures(schemaBody(read('src/env.ts')), SCHEMA_KEY));
  const sampleKeys = sorted(captures(read('sample.env'), SAMPLE_KEY));

  it('finds keys on both sides, so a broken pattern is not read as agreement', () => {
    expect(schemaKeys.length).toBeGreaterThan(0);
    expect(sampleKeys.length).toBeGreaterThan(0);
  });

  it('documents every schema variable in sample.env', () => {
    expect(schemaKeys.filter((key) => !sampleKeys.includes(key))).toEqual([]);
  });

  it('validates every sample.env variable in the schema', () => {
    expect(sampleKeys.filter((key) => !schemaKeys.includes(key))).toEqual([]);
  });
});

const WALKTHROUGH = 'agent_rules/03-code-walkthrough.md';

/** The module map is the first fenced block in the walkthrough. */
function moduleMap(source: string): string {
  const [block] = /```[\S\s]*?```/.exec(source) ?? [];

  if (block === undefined) {
    throw new Error(`Could not find the fenced module map in ${WALKTHROUGH}`);
  }

  return block;
}

/*
 * One flat character class, then a filter on the parsed extension — rather than
 * a pattern ending in `\.ts`, where the extension could be claimed either by the
 * name or by the tail and the engine has to backtrack to find out which.
 */
const WORD_LIKE = /[\w.-]+/g;

function tsFileNames(text: string): string[] {
  return (text.match(WORD_LIKE) ?? []).filter((token) => parse(token).ext === '.ts');
}

/** The trees the module map covers: the application, and the scripts that check it. */
const MAPPED_TREES = ['src', 'scripts'];

function sourceFileNames(): string[] {
  const entries = MAPPED_TREES.flatMap((tree) =>
    readdirSync(join(repoRoot, tree), { encoding: 'utf8', recursive: true })
  );

  return entries.filter((entry) => parse(entry).ext === '.ts').map((entry) => basename(entry));
}

describe(`src/, scripts/ and ${WALKTHROUGH}`, () => {
  const mapped = sorted(tsFileNames(moduleMap(read(WALKTHROUGH))));
  const actual = sorted(sourceFileNames());

  it('lists every source file in the module map', () => {
    expect(actual.filter((name) => !mapped.includes(name))).toEqual([]);
  });

  it('maps no file that has since been deleted or renamed', () => {
    expect(mapped.filter((name) => !actual.includes(name))).toEqual([]);
  });
});

/*
 * `.claude/rules`, `.clinerules` and `.kilocode/rules` are symlinks to
 * `agent_rules/`, so every agent reads one set of files. Replace one with a real
 * directory — which is what happens when a tool copies rather than follows it —
 * and the copies diverge silently, each agent obeying a different vintage of the
 * rules. Nothing else in the repository would notice.
 */
const RULE_MIRRORS = ['.claude/rules', '.clinerules', '.kilocode/rules'];

describe('agent rule mirrors', () => {
  const ruleFiles = readdirSync(join(repoRoot, 'agent_rules'), { encoding: 'utf8' });

  it('finds rule files to compare, so an empty list is not read as agreement', () => {
    expect(ruleFiles.length).toBeGreaterThan(0);
  });

  it('serves identical content through every mirror', () => {
    const divergent = RULE_MIRRORS.flatMap((mirror) =>
      ruleFiles
        .filter((file) => read(`${mirror}/${file}`) !== read(`agent_rules/${file}`))
        .map((file) => `${mirror}/${file}`)
    );

    expect(divergent).toEqual([]);
  });
});

/*
 * `AGENTS.md` is the cross-tool entry point (Codex, Cursor, Gemini CLI and
 * others look for it). It cannot be a symlink the way the other mirrors are —
 * a file cannot point at a directory — so it is a hand-written pointer, which
 * makes it the one mirror that can quietly fall behind.
 */
describe('AGENTS.md', () => {
  const linked = sorted(
    captures(read('AGENTS.md'), /agent_rules\/([\w.-]+)/g).filter(
      (name) => parse(name).ext === '.md'
    )
  );
  const actual = sorted(readdirSync(join(repoRoot, 'agent_rules'), { encoding: 'utf8' }));

  it('links every rule file', () => {
    expect(actual.filter((name) => !linked.includes(name))).toEqual([]);
  });

  it('links nothing that has been deleted or renamed', () => {
    expect(linked.filter((name) => !actual.includes(name))).toEqual([]);
  });
});

/*
 * The numbers the rules quote, against the configs that hold them.
 *
 * These are read out of the config files as text rather than by importing them.
 * Importing would be more faithful, but `.oxlintrc.json` carries comments,
 * `stryker.conf.mjs` is plain JS, and `aube-workspace.yaml` is not JavaScript at
 * all — so most probes would be text anyway, and one mechanism reads better
 * than three. Prettier owns the formatting of every file involved, which is
 * what keeps the patterns stable.
 *
 * A probe that stops matching fails the same way a drifted number does: loudly,
 * naming the setting.
 */
interface Probe {
  readonly file: string;
  readonly pattern: RegExp;
  /** Divides the captured number, for a config that stores a different unit. */
  readonly perUnit: number;
}

/** `"eslint/max-depth": ["error", { "max": 3 }]` — the first occurrence. */
function oxlintCap(rule: string): Probe {
  return {
    file: '.oxlintrc.json',
    pattern: new RegExp(`"eslint/${rule}":\\s*\\[[^\\]]*?"max":\\s*(\\d+)`),
    perUnit: 1,
  };
}

/** `minModules: 20` in `architecture.config.ts`. */
function architectureThreshold(name: string): Probe {
  return { file: 'architecture.config.ts', pattern: new RegExp(`${name}:\\s*(\\d+)`), perUnit: 1 };
}

const PROBES: Record<string, Probe> = {
  complexity: oxlintCap('complexity'),
  'coverage.thresholds': { file: 'vitest.config.ts', pattern: /statements:\s*(\d+)/, perUnit: 1 },
  'max-depth': oxlintCap('max-depth'),
  'max-lines': oxlintCap('max-lines'),
  'max-lines-per-function': oxlintCap('max-lines-per-function'),
  'max-params': oxlintCap('max-params'),
  'max-statements': oxlintCap('max-statements'),
  maxFanOut: architectureThreshold('maxFanOut'),
  maxPropagationCost: architectureThreshold('maxPropagationCost'),
  minFolderFit: architectureThreshold('minFolderFit'),
  minModules: architectureThreshold('minModules'),
  // Stored in minutes, quoted in days.
  minimumReleaseAge: {
    file: 'aube-workspace.yaml',
    pattern: /minimumReleaseAge:\s*(\d+)/,
    perUnit: 60 * 24,
  },
  printWidth: { file: '.prettierrc', pattern: /"printWidth":\s*(\d+)/, perUnit: 1 },
  'thresholds.break': { file: 'stryker.conf.mjs', pattern: /break:\s*(\d+)/, perUnit: 1 },
};

function probeValue(setting: string, probe: Probe): number {
  const [, captured] = probe.pattern.exec(read(probe.file)) ?? [];

  if (captured === undefined) {
    throw new Error(`Probe for "${setting}" no longer matches anything in ${probe.file}`);
  }

  return Number(captured) / probe.perUnit;
}

/** Rows of the "numbers" table: a backticked setting, then its value. */
const TABLE_ROW = /^\|\s*`([^`]+)`[^|]*\|\s*(\d+)\s*\|/gm;

function documentedNumbers(): Map<string, number> {
  const rows = [...read('agent_rules/02-coding-guidelines.md').matchAll(TABLE_ROW)];

  return new Map(rows.map((row) => [row[1] ?? '', Number(row[2])]));
}

describe('the numbers agent_rules quotes', () => {
  const documented = documentedNumbers();

  it('documents every setting that has a probe, and no others', () => {
    expect(sorted(documented.keys())).toEqual(sorted(Object.keys(PROBES)));
  });

  it('quotes the value the config actually holds', () => {
    const drifted = Object.entries(PROBES)
      .map(([setting, probe]) => ({
        actual: probeValue(setting, probe),
        documented: documented.get(setting),
        setting,
      }))
      .filter((row) => row.documented !== row.actual);

    expect(drifted).toEqual([]);
  });

  it('keeps the four coverage thresholds on one number', () => {
    const thresholds = captures(
      read('vitest.config.ts'),
      /(?:statements|branches|functions|lines):\s*(\d+)/g
    );

    expect(thresholds).toHaveLength(4);
    expect(new Set(thresholds).size).toBe(1);
  });
});

/*
 * Two scanners, one set of reviewed exceptions. `aube audit` and osv-scanner
 * read overlapping advisory data on `pre-push`, so an advisory waived in one
 * and not the other does not get waived — the push still fails, and the fix
 * that suggests itself is widening whichever list is shorter without the
 * review that granted the first entry.
 */
const ADVISORY_ID = /(GHSA(?:-[\da-z]{4}){3})/g;

/** The `audit.ignore` block: from `ignore:` to the next unindented line. */
function auditIgnoreBlock(source: string): string {
  const [, block] = /^audit:\n[\t ]+ignore:\n((?:[\t ]+.*\n?)*)/m.exec(source) ?? [];

  if (block === undefined) {
    throw new Error('Could not find the audit.ignore list in aube-workspace.yaml');
  }

  return block;
}

describe('aube-workspace.yaml audit.ignore and osv-scanner.toml', () => {
  const aubeIgnored = sorted(captures(auditIgnoreBlock(read('aube-workspace.yaml')), ADVISORY_ID));
  const osvIgnored = sorted(
    captures(read('osv-scanner.toml'), /^id = "([^"]+)"/gm).filter((id) => id.startsWith('GHSA'))
  );

  it('finds the ignore list on the aube side, so a broken pattern is not read as agreement', () => {
    expect(aubeIgnored.length).toBeGreaterThan(0);
  });

  it('waives the same advisories in both scanners', () => {
    expect(osvIgnored).toEqual(aubeIgnored);
  });
});

/*
 * A waiver that waits on a fix carries `ignoreUntil` in `osv-scanner.toml`.
 * Past that date osv-scanner reports the advisory again, but only on
 * `pre-push`. This fails the commit gate on the same date, so the bump is due
 * while the work is still local — the same expiry `deferredWork.test.ts`
 * gives a dated TODO.
 */
interface Waiver {
  id: string | undefined;
  until: string | undefined;
}

function osvWaivers(source: string): Waiver[] {
  return source
    .split('[[IgnoredVulns]]')
    .slice(1)
    .map((block) => ({
      id: /^id = "([^"]+)"/m.exec(block)?.[1],
      until: /^ignoreUntil = (\d{4}-\d{2}-\d{2})$/m.exec(block)?.[1],
    }));
}

/** Expires on its date, not the day after, as a dated TODO does. */
function hasExpired(waiver: Waiver, today: string): boolean {
  return waiver.until !== undefined && waiver.until <= today;
}

describe('osv-scanner.toml waiver dates', () => {
  const source = read('osv-scanner.toml');
  const waivers = osvWaivers(source);

  it('reads an id and every date, so a broken pattern is not read as no expiry', () => {
    expect(waivers.length).toBeGreaterThan(0);
    expect(waivers.filter((waiver) => waiver.id === undefined)).toEqual([]);
    expect(waivers.filter((waiver) => waiver.until !== undefined)).toHaveLength(
      captures(source, /^(ignoreUntil)\b/gm).length
    );
  });

  it('holds no waiver on or past its ignoreUntil date', () => {
    const today = new Date().toISOString().slice(0, 10);

    expect(waivers.filter((waiver) => hasExpired(waiver, today))).toEqual([]);
  });
});

/*
 * sonarjs runs as an oxlint JS plugin, and `.oxlintrc.json` lists its rules one
 * by one: JSONC cannot spread the plugin's recommended config. A plugin upgrade
 * that adds a recommended rule would leave it silently off. Every recommended
 * rule has to be either configured (on or off) or named in an "instead of
 * sonarjs/…" comment beside the native rule that covers it.
 */
const SonarjsPlugin = z.object({
  configs: z.object({ recommended: z.object({ rules: z.record(z.string(), z.unknown()) }) }),
  rules: z.record(z.string(), z.unknown()),
});

function loadSonarjs(): z.infer<typeof SonarjsPlugin> {
  const required: unknown = createRequire(join(repoRoot, 'package.json'))('eslint-plugin-sonarjs');

  return SonarjsPlugin.parse(required);
}

function isOn(setting: unknown): boolean {
  const severity: unknown = Array.isArray(setting) ? setting[0] : setting;

  return severity !== 'off' && severity !== 0;
}

describe('.oxlintrc.json and the sonarjs recommended set', () => {
  const plugin = loadSonarjs();
  const recommended = sorted(
    Object.entries(plugin.configs.recommended.rules)
      .filter(([, setting]) => isOn(setting))
      .map(([name]) => name.replace(/^sonarjs\//, ''))
  );
  const config = read('.oxlintrc.json');
  const configured = sorted(captures(config, /"sonarjs\/([\da-z-]+)":/g));
  const coveredNatively = sorted(captures(config, /instead of sonarjs\/([\da-z-]+)/g));

  it('finds rules on both sides, so a broken pattern is not read as agreement', () => {
    expect(recommended.length).toBeGreaterThan(0);
    expect(configured.length).toBeGreaterThan(0);
  });

  it('configures or replaces every recommended rule', () => {
    const accountedFor = new Set([...configured, ...coveredNatively]);

    expect(recommended.filter((name) => !accountedFor.has(name))).toEqual([]);
  });

  it('configures no rule the plugin does not have', () => {
    expect(configured.filter((name) => !(name in plugin.rules))).toEqual([]);
  });
});
