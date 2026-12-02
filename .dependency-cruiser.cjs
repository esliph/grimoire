module.exports = {
  forbidden: [
    {
      name: 'query-no-operational-store',
      comment:
        'FR-0001: the read query serving role does not access the operational store.',
      severity: 'error',
      from: { path: '^src/roles/query' },
      to: { path: '^src/(db/postgres|queue|projects|sync|publishing/pointer)', reachable: true },
    },
    {
      name: 'query-no-store-driver',
      comment: 'CON-0001: the query role holds no store credential and no store client.',
      severity: 'error',
      from: { path: '^src/roles/query' },
      to: { path: '(^|/)node_modules/(@types/)?(pg|kysely|node-pg-migrate)/', reachable: true },
    },
    {
      name: 'query-no-repository',
      comment: 'FR-0001: only the background role accesses documentation repositories.',
      severity: 'error',
      from: { path: '^src/roles/query' },
      to: { path: '^src/git', reachable: true },
    },
    {
      name: 'serving-roles-no-cipher',
      comment: 'CON-0001: the serving roles have no access to the encryption master key.',
      severity: 'error',
      from: { path: '^src/roles/(query|admin)' },
      to: { path: '^src/projects/cipher', reachable: true },
    },
    {
      name: 'roles-do-not-import-each-other',
      comment: 'FR-0002: roles communicate through internal interfaces and the queue, never with each other.',
      severity: 'error',
      from: { path: '^src/roles/([^/]+)/' },
      to: { path: '^src/roles/[^/]+/', pathNot: '^src/roles/$1/' },
    },
    {
      name: 'roles-no-http-client',
      comment: 'FR-0002: no role calls another over an internal network.',
      severity: 'error',
      from: { path: '^src/roles' },
      to: { path: '(^|/)node_modules/(undici|axios|node-fetch|got|superagent|ky)/', reachable: true },
    },
    {
      name: 'roles-no-core-network',
      comment: 'FR-0002: no role calls another over an internal network.',
      severity: 'error',
      from: { path: '^src/roles' },
      to: { path: '^(node:)?(http|https|http2|net)$', reachable: true },
    },
    {
      name: 'credential-code-no-store',
      comment: 'CON-0002: the credential command and the verifier module never reach the operational store.',
      severity: 'error',
      from: { path: '^src/(cli/generate-credential|credentials/)' },
      to: { path: '^src/db/', reachable: true },
    },
    {
      name: 'production-does-not-import-bench',
      comment:
        'FR-0043: the bench is disposable and is not maintained after the measurement. ' +
        'What crosses into Slice 1 are parameters, not code.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^bench/' },
    },
    {
      name: 'bench-does-not-import-production',
      comment:
        'FR-0043: the bench runs with no project registration, no publishable ' +
        'artifact and no read operations — hence without depending on the code that implements them.',
      severity: 'error',
      from: { path: '^bench/' },
      to: { path: '^src/' },
    },
    {
      name: 'no-circular-dependency',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.test\\.ts$' },
  },
};
