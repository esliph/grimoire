import Fastify from 'fastify';
import type { ActiveRole } from '../types.js';

export async function startAdmin(options: { port: number }): Promise<ActiveRole> {
  const app = Fastify({ logger: true });

  app.get('/health', async () => ({ role: 'admin', status: 'ok' }));

  await app.listen({ port: options.port, host: '0.0.0.0' });

  return {
    name: 'admin',
    async stop() { await app.close(); },
  };
}
