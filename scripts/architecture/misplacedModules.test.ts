import { describe, expect, it } from 'vitest';

import { graphOf } from './__fixtures__/graphs';
import { misplacedModules } from './misplacedModules';

describe('misplacedModules', () => {
  it('flags a shared helper whose only users sit in one other folder', () => {
    const graph = graphOf([
      ['src/orders/a.ts', 'src/shared/format.ts'],
      ['src/orders/b.ts', 'src/shared/format.ts'],
    ]);

    expect(misplacedModules(graph)).toEqual([
      {
        module: 'src/shared/format.ts',
        ownFolderLinks: 0,
        candidateFolder: 'src/orders',
        candidateFolderLinks: 2,
      },
    ]);
  });

  it('counts the modules a module imports as well as the ones importing it', () => {
    const graph = graphOf([
      ['src/billing/invoice.ts', 'src/orders/a.ts'],
      ['src/billing/invoice.ts', 'src/orders/b.ts'],
      ['src/billing/total.ts', 'src/billing/invoice.ts'],
    ]);

    expect(misplacedModules(graph).map((entry) => entry.module)).toEqual([
      'src/billing/invoice.ts',
    ]);
  });

  it('leaves a module with no links at all alone', () => {
    expect(misplacedModules(graphOf([], ['src/orders/lonely.ts']))).toEqual([]);
  });

  it('leaves a module with a single link to another folder alone', () => {
    expect(misplacedModules(graphOf([['src/orders/a.ts', 'src/shared/format.ts']]))).toEqual([]);
  });

  it('leaves a module alone when its own folder pulls as hard as the other', () => {
    const graph = graphOf([
      ['src/billing/invoice.ts', 'src/orders/a.ts'],
      ['src/billing/invoice.ts', 'src/orders/b.ts'],
      ['src/billing/total.ts', 'src/billing/invoice.ts'],
      ['src/billing/tax.ts', 'src/billing/invoice.ts'],
    ]);

    expect(misplacedModules(graph).map((entry) => entry.module)).toEqual([]);
  });

  it('names the folder with the most links, and the first by name on a tie', () => {
    const graph = graphOf([
      ['src/shared/format.ts', 'src/users/a.ts'],
      ['src/shared/format.ts', 'src/users/b.ts'],
      ['src/shared/format.ts', 'src/billing/a.ts'],
      ['src/shared/format.ts', 'src/billing/b.ts'],
      ['src/shared/format.ts', 'src/orders/a.ts'],
    ]);

    expect(misplacedModules(graph).map((entry) => entry.candidateFolder)).toEqual(['src/billing']);
  });
});
