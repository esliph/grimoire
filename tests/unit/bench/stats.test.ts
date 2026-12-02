import { describe, expect, it } from 'vitest';
import { bootstrapMeanCi, median, pairedBootstrapDeltaCi, seededRandom } from '../../../bench/src/stats.js';

const halfOnes = (length: number): number[] => Array.from({ length }, (_, i) => (i % 2 === 0 ? 1 : 0));

describe('median', () => {
  it('is the middle value of an odd-length list', () => {
    expect(median([3, 1, 2])).toBe(2);
  });

  it('is the mean of the two middle values of an even-length list', () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('bootstrapMeanCi', () => {
  it('collapses to the value when every question scores the same', () => {
    expect(bootstrapMeanCi([1, 1, 1, 1], seededRandom(1))).toEqual({ low: 1, high: 1 });
  });

  it('spans about ±15 p.p. around 50% for 40 binary questions', () => {
    const interval = bootstrapMeanCi(halfOnes(40), seededRandom(1));

    expect(interval.low).toBeLessThan(0.5);
    expect(interval.high).toBeGreaterThan(0.5);
    expect(interval.high - interval.low).toBeGreaterThan(0.2);
    expect(interval.high - interval.low).toBeLessThan(0.4);
  });

  it('gives the same interval for the same seed', () => {
    const values = halfOnes(40);

    const [first, second] = [bootstrapMeanCi(values, seededRandom(7)), bootstrapMeanCi(values, seededRandom(7))];

    expect(first).toEqual(second);
  });
});

describe('pairedBootstrapDeltaCi', () => {
  it('pairs by question: identical configurations give exactly zero, although each one varies', () => {
    const values = halfOnes(40);

    expect(pairedBootstrapDeltaCi(values, [...values], seededRandom(1))).toEqual({ low: 0, high: 0 });
  });
});
