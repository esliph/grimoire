import { describe, expect, it } from 'vitest';
import { gateVerdict } from '../../../bench/src/report.js';

describe('gateVerdict', () => {
  it('states the interval and cites OD-0003 when the CI crosses 85%', () => {
    const verdict = gateVerdict(0.86, { low: 0.75, high: 0.95 });

    expect(verdict).toContain('** MET —');
    expect(verdict).toContain('[75.0%, 95.0%]');
    expect(verdict).toContain('OD-0003');
  });

  it('does not cite OD-0003 when the whole CI is above 85%', () => {
    const verdict = gateVerdict(0.95, { low: 0.9, high: 0.99 });

    expect(verdict).toContain('** MET —');
    expect(verdict).not.toContain('OD-0003');
  });

  it('declares NOT MET below 85%, citing OD-0003 when the CI crosses it', () => {
    const verdict = gateVerdict(0.8, { low: 0.7, high: 0.9 });

    expect(verdict).toContain('** NOT MET —');
    expect(verdict).toContain('OD-0003');
  });
});
