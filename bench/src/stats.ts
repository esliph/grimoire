export type Interval = { low: number; high: number };

export const BOOTSTRAP_RESAMPLES = 10_000;

// mulberry32: `Math.random` cannot be seeded, and the report must be reproducible.
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error('the median of an empty list is undefined');

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

function resampledMeans(values: readonly number[], random: () => number, resamples: number): number[] {
  const means: number[] = [];
  for (let resample = 0; resample < resamples; resample += 1) {
    let sum = 0;
    for (let draw = 0; draw < values.length; draw += 1) {
      sum += values[Math.floor(random() * values.length)]!;
    }

    means.push(sum / values.length);
  }

  return means.sort((a, b) => a - b);
}

const percentile = (sorted: readonly number[], fraction: number): number =>
  sorted[Math.round(fraction * (sorted.length - 1))]!;

export function bootstrapMeanCi(
  values: readonly number[],
  random: () => number,
  resamples = BOOTSTRAP_RESAMPLES,
): Interval {
  if (values.length === 0) throw new Error('cannot bootstrap an empty sample');

  const means = resampledMeans(values, random, resamples);

  return { low: percentile(means, 0.025), high: percentile(means, 0.975) };
}

export function pairedBootstrapDeltaCi(
  a: readonly number[],
  b: readonly number[],
  random: () => number,
  resamples = BOOTSTRAP_RESAMPLES,
): Interval {
  if (a.length !== b.length) throw new Error('paired samples must have the same length');

  return bootstrapMeanCi(
    a.map((value, index) => value - b[index]!),
    random,
    resamples,
  );
}
