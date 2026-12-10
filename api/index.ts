import type { IncomingMessage, ServerResponse } from 'http';
import type { Express } from 'express';
import { createApp } from '../server.ts';

let cachedApp: Express | null = null;

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (!cachedApp) {
    cachedApp = await createApp();
  }
  return cachedApp(req as unknown as Parameters<Express>[0], res as unknown as Parameters<Express>[1]);
}
