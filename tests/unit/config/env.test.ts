import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/env.js';

const base = { GRIMOIRE_ROLES: 'all', GRIMOIRE_POSTGRES_URL: 'postgres://grimoire:grimoire@postgres:5432/grimoire' };

describe('loadConfig', () => {
  it('reads roles and the store URL', () => {
    const config = loadConfig(base);

    expect([...config.roles].sort()).toEqual(['admin', 'migrate', 'query', 'worker']);
    expect(config.postgresUrl).toBe(base.GRIMOIRE_POSTGRES_URL);
  });

  it('requires the store URL when a role that uses it is present', () => {
    expect(() => loadConfig({ GRIMOIRE_ROLES: 'worker' })).toThrow(/GRIMOIRE_POSTGRES_URL/);
  });

  it('does not require the store URL in the isolated query role (CON-0001)', () => {
    const config = loadConfig({ GRIMOIRE_ROLES: 'query' });

    expect(config.postgresUrl).toBeNull();
  });

  it('rejects the presence of the store URL in the isolated query role (CON-0001)', () => {
    expect(() =>
      loadConfig({ GRIMOIRE_ROLES: 'query', GRIMOIRE_POSTGRES_URL: 'postgres://grimoire:grimoire@postgres:5432/grimoire' }),
    ).toThrow(/GRIMOIRE_POSTGRES_URL/);
  });

  it('rejects the master key in the isolated query role (CON-0001)', () => {
    expect(() => loadConfig({ GRIMOIRE_ROLES: 'query', GRIMOIRE_MASTER_KEY: 'x' })).toThrow(/GRIMOIRE_MASTER_KEY/);
  });

  it.each(['PGPASSWORD', 'PGHOST', 'PGUSER', 'PGDATABASE'])(
    'rejects the libpq variable %s in the isolated query role (CON-0001)',
    (name) => {
      expect(() => loadConfig({ GRIMOIRE_ROLES: 'query', [name]: 'x' })).toThrow(new RegExp(name));
    },
  );

  it('accepts the libpq variables in a role that uses the store', () => {
    expect(() => loadConfig({ ...base, PGPASSWORD: 'x' })).not.toThrow();
  });

  it('uses the default admin port', () => {
    const config = loadConfig(base);

    expect(config.adminPort).toBe(3000);
  });

  it('accepts a port override', () => {
    const config = loadConfig({ ...base, GRIMOIRE_ADMIN_PORT: '8080' });

    expect(config.adminPort).toBe(8080);
  });

  it('rejects a non-numeric port naming the variable', () => {
    expect(() => loadConfig({ ...base, GRIMOIRE_QUERY_PORT: 'abc' })).toThrow(/GRIMOIRE_QUERY_PORT/);
  });
});
