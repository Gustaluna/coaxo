// The order of mostrarAchados() in app.js.
import { describe, expect, it } from 'vitest';
import type { Listed } from '@/certainty/decider';
import { doubtOf, nextRows } from '@/listening/found-rows';

const one = (i: number, cantando = false) => ({ i, cantando }) as Listed;
const found = (list: Listed[], guesses: number[] | null = null) => ({
  list,
  guesses,
  noise: null,
});

describe('the rows of what was heard', () => {
  it('come in as the species appear and stay where they are', () => {
    const first = nextRows([], found([one(5, true)]));
    expect(first).toEqual(['5']);
    // The list comes sorted by score: the screen keeps the order of arrival.
    expect(nextRows(first, found([one(2, true), one(5, true)]))).toEqual(['5', '2']);
  });

  it('puts what was found after the candidates, only while nothing sings', () => {
    const rows = nextRows(['5'], found([one(5)], [7, 8, 5]));
    expect(rows).toEqual(['d7', 'd8', '5']);
    expect(doubtOf(found([one(5, true)], [7]))).toBeNull();
    expect(nextRows(rows, found([one(5, true)], [7]))).toEqual(['5']);
  });

  it('drops what left the list and the candidates', () => {
    expect(nextRows(['d7', '3'], found([], []))).toEqual([]);
  });
});
