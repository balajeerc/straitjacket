import { describe, expect, it } from 'vitest';

import { reachableFrom, successorsOf } from './reach';

function edges(...arrows: [string, string][]): { from: string; to: string }[] {
  return arrows.map(([from, to]) => ({ from, to }));
}

describe('successorsOf', () => {
  it('lists what each node points at, in edge order', () => {
    const successors = successorsOf(edges(['a', 'b'], ['c', 'a'], ['a', 'c']));

    expect([...successors]).toEqual([
      ['a', ['b', 'c']],
      ['c', ['a']],
    ]);
  });
});

describe('reachableFrom', () => {
  it('follows a chain to its end, starting node included', () => {
    const successors = successorsOf(edges(['a', 'b'], ['b', 'c'], ['x', 'a']));

    expect([...reachableFrom(successors, 'a')]).toEqual(['a', 'b', 'c']);
  });

  it('stops at a cycle instead of walking it forever', () => {
    const successors = successorsOf(edges(['a', 'b'], ['b', 'a']));

    expect([...reachableFrom(successors, 'b')]).toEqual(['b', 'a']);
  });

  it('reaches only itself from a node that points nowhere', () => {
    const successors = successorsOf(edges(['a', 'b']));

    expect([...reachableFrom(successors, 'b')]).toEqual(['b']);
  });

  it('visits a node reached by two routes once', () => {
    const successors = successorsOf(edges(['a', 'b'], ['a', 'c'], ['b', 'd'], ['c', 'd']));

    expect([...reachableFrom(successors, 'a')]).toEqual(['a', 'b', 'c', 'd']);
  });
});
