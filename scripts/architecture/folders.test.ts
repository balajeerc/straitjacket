import { describe, expect, it } from 'vitest';

import { graphOf } from './__fixtures__/graphs';
import { folderCycles, folderLinks, folderOf } from './folders';

describe('folderOf', () => {
  it('is the directory that directly holds the module', () => {
    expect(folderOf('src/orders/api/client.ts')).toBe('src/orders/api');
  });

  it('is "." for a module at the root', () => {
    expect(folderOf('index.ts')).toBe('.');
  });
});

describe('folderLinks', () => {
  it('leaves out imports that stay inside a folder', () => {
    expect(folderLinks(graphOf([['src/a/x.ts', 'src/a/y.ts']]))).toEqual([]);
  });

  it('groups the imports between one pair of folders, in each direction separately', () => {
    const links = folderLinks(
      graphOf([
        ['src/a/x.ts', 'src/b/y.ts'],
        ['src/a/z.ts', 'src/b/y.ts'],
        ['src/b/y.ts', 'src/a/x.ts'],
      ])
    );

    expect(links).toEqual([
      {
        from: 'src/a',
        to: 'src/b',
        edges: [
          { from: 'src/a/x.ts', to: 'src/b/y.ts' },
          { from: 'src/a/z.ts', to: 'src/b/y.ts' },
        ],
      },
      { from: 'src/b', to: 'src/a', edges: [{ from: 'src/b/y.ts', to: 'src/a/x.ts' }] },
    ]);
  });

  it('puts the busiest pair first, then orders by importing and imported folder', () => {
    const links = folderLinks(
      graphOf([
        ['src/c/x.ts', 'src/a/x.ts'],
        ['src/b/x.ts', 'src/c/x.ts'],
        ['src/b/x.ts', 'src/a/x.ts'],
        ['src/d/x.ts', 'src/e/x.ts'],
        ['src/d/y.ts', 'src/e/x.ts'],
      ])
    );

    expect(links.map((link) => `${link.from}>${link.to}`)).toEqual([
      'src/d>src/e',
      'src/b>src/a',
      'src/b>src/c',
      'src/c>src/a',
    ]);
  });
});

describe('folderCycles', () => {
  it('finds two folders that import each other through different modules', () => {
    const links = folderLinks(
      graphOf([
        ['src/a/x.ts', 'src/b/y.ts'],
        ['src/b/z.ts', 'src/a/w.ts'],
      ])
    );

    expect(folderCycles(links)).toEqual([['src/a', 'src/b']]);
  });

  it('finds a loop through three folders, listed once', () => {
    const links = folderLinks(
      graphOf([
        ['src/a/x.ts', 'src/b/x.ts'],
        ['src/b/x.ts', 'src/c/x.ts'],
        ['src/c/x.ts', 'src/a/x.ts'],
      ])
    );

    expect(folderCycles(links)).toEqual([['src/a', 'src/b', 'src/c']]);
  });

  it('lists a cycle’s folders in path order, whichever way imports most', () => {
    const links = folderLinks(
      graphOf([
        ['src/b/x.ts', 'src/a/x.ts'],
        ['src/b/y.ts', 'src/a/x.ts'],
        ['src/a/x.ts', 'src/b/z.ts'],
      ])
    );

    expect(folderCycles(links)).toEqual([['src/a', 'src/b']]);
  });

  it('finds nothing in folders that only import one way', () => {
    const links = folderLinks(
      graphOf([
        ['src/a/x.ts', 'src/b/x.ts'],
        ['src/b/x.ts', 'src/c/x.ts'],
        ['src/a/x.ts', 'src/c/x.ts'],
      ])
    );

    expect(folderCycles(links)).toEqual([]);
  });

  it('keeps separate cycles separate, even when one feeds the other', () => {
    const links = folderLinks(
      graphOf([
        ['src/a/x.ts', 'src/b/x.ts'],
        ['src/b/x.ts', 'src/a/x.ts'],
        ['src/b/x.ts', 'src/c/x.ts'],
        ['src/c/x.ts', 'src/d/x.ts'],
        ['src/d/x.ts', 'src/c/x.ts'],
      ])
    );

    expect(folderCycles(links)).toEqual([
      ['src/a', 'src/b'],
      ['src/c', 'src/d'],
    ]);
  });
});
