import { describe, expect, it } from 'vitest';
import { ROLES, parseRoles } from '../../../src/config/roles.js';

describe('parseRoles', () => {
  it('accepts a single role', () => {
    expect([...parseRoles('worker')]).toEqual(['worker']);
  });

  it('accepts several comma-separated roles, ignoring spaces', () => {
    expect([...parseRoles(' admin , worker ')].sort()).toEqual(['admin', 'worker']);
  });

  it('expands "all" into the four roles', () => {
    expect([...parseRoles('all')].sort()).toEqual([...ROLES].sort());
  });

  it('removes duplicates', () => {
    expect([...parseRoles('worker,worker')]).toEqual(['worker']);
  });

  it('rejects missing input naming the variable', () => {
    expect(() => parseRoles(undefined)).toThrow(/GRIMOIRE_ROLES/);
  });

  it('rejects empty input naming the variable', () => {
    expect(() => parseRoles('  ')).toThrow(/GRIMOIRE_ROLES/);
  });

  it('rejects an unknown role naming the value and the accepted ones', () => {
    expect(() => parseRoles('admin,frontend')).toThrow(/frontend.*admin, worker, query, migrate/s);
  });
});
