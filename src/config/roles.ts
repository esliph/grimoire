export const ROLES = ['admin', 'worker', 'query', 'migrate'] as const;

export type Role = (typeof ROLES)[number];

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function parseRoles(raw: string | undefined): ReadonlySet<Role> {
  const text = (raw ?? '').trim();
  if (text === '') {
    throw new Error(
      'GRIMOIRE_ROLES was not provided. Use "all" or a comma-separated list of: ' + ROLES.join(', '),
    );
  }

  if (text === 'all') {
    return new Set(ROLES);
  }

  const requested = text.split(',').map((part) => part.trim()).filter((part) => part !== '');
  const roles = new Set<Role>();
  for (const request of requested) {
    if (!isRole(request)) {
      throw new Error(`GRIMOIRE_ROLES contains the unknown role "${request}". Accepted: ${ROLES.join(', ')}`);
    }

    roles.add(request);
  }

  if (roles.size === 0) {
    throw new Error(`GRIMOIRE_ROLES named no role. Accepted: ${ROLES.join(', ')}`);
  }

  return roles;
}
