import type { Role } from '../config/roles.js';

export type ActiveRole = { name: Role; stop(): Promise<void> };
