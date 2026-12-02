import { parseRoles, type Role } from './roles.js';

export type Config = {
  roles: ReadonlySet<Role>;
  /** Null only in the isolated query role, which does not reach the store (CON-0001). */
  postgresUrl: string | null;
  adminPort: number;
  queryPort: number;
};

function readPort(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0 || value > 65535) {
    throw new Error(`${name} must be a valid port number; received "${raw}"`);
  }

  return value;
}

const ROLES_USING_STORE: readonly Role[] = ['admin', 'worker', 'migrate'];

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const roles = parseRoles(env.GRIMOIRE_ROLES);
  const usesStore = ROLES_USING_STORE.some((role) => roles.has(role));

  if (!usesStore) {
    // Isolated query role: the absence of credentials is an architectural
    // guarantee (CON-0001), so their presence is a startup error, not tolerated
    // configuration.
    if (env.GRIMOIRE_POSTGRES_URL !== undefined && env.GRIMOIRE_POSTGRES_URL !== '') {
      throw new Error(
        'GRIMOIRE_POSTGRES_URL is present in a process that takes on only the query role. ' +
          'That role does not access the operational store (CON-0001); remove the variable.',
      );
    }
    if (env.GRIMOIRE_MASTER_KEY !== undefined && env.GRIMOIRE_MASTER_KEY !== '') {
      throw new Error(
        'GRIMOIRE_MASTER_KEY is present in a process that takes on only the query role. ' +
          'That role has no access to the encryption master key (CON-0001); remove the variable.',
      );
    }

    const libpqVariable = Object.keys(env).find((name) => name.startsWith('PG') && env[name] !== '' && env[name] !== undefined);
    if (libpqVariable !== undefined) {
      throw new Error(
        `${libpqVariable} is present in a process that takes on only the query role. ` +
          'The PostgreSQL client variables are a store credential, and that role has none (CON-0001); remove the variable.',
      );
    }
  }

  const postgresUrl = usesStore ? (env.GRIMOIRE_POSTGRES_URL ?? '') : null;
  if (usesStore && postgresUrl === '') {
    throw new Error('GRIMOIRE_POSTGRES_URL is required for the admin, worker and migrate roles');
  }

  return {
    roles,
    postgresUrl,
    adminPort: readPort(env, 'GRIMOIRE_ADMIN_PORT', 3000),
    queryPort: readPort(env, 'GRIMOIRE_QUERY_PORT', 3001),
  };
}
