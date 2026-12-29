import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { previewContext } from '../preview-context.mjs';
import { previewHandler } from '../preview-handler.mjs';

let db;
export default async function handler(req, res) {
  try {
    const connectionString = process.env.KALENDA_PREVIEW_DATABASE_URL;
    if (!connectionString || new URL(connectionString).pathname !== '/kalenda_ordinatio_preview') {
      throw new Error('Kalenda-Preview-Datenbank fehlt.');
    }
    db ??= new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 2 }) });
    const context = await previewContext(db);
    await previewHandler({ ...context, db })(req, res);
  } catch (error) {
    console.error('Kalenda Preview:', error.name);
    res.writeHead(503, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ detail: 'Kalenda Preview ist gerade nicht verfügbar.' }));
  }
}
