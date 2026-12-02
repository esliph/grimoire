import Fastify from 'fastify';
import type { ActiveRole } from '../types.js';

export async function startQuery(options: { port: number }): Promise<ActiveRole> {
  const app = Fastify({ logger: true });

  app.get('/health', async () => ({ role: 'query', status: 'ok' }));

  await app.listen({ port: options.port, host: '0.0.0.0' });

  return {
    name: 'query',
    async stop() { await app.close(); },
  };
}
