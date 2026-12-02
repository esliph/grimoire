import { parseRoles } from './config/roles.js';
import { runMigrateRole } from './roles/migrate/index.js';

const roles = parseRoles(process.env.GRIMOIRE_ROLES);

if (roles.has('migrate')) {
  const url = process.env.GRIMOIRE_POSTGRES_URL;
  if (url === undefined || url === '') {
    throw new Error('GRIMOIRE_POSTGRES_URL is required for the migrate role');
  }

  await runMigrateRole(url);
}
