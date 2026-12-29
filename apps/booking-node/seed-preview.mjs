import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { previewContext } from './preview-context.mjs';

const connectionString = process.env.DATABASE_URL;
if (!connectionString || new URL(connectionString).pathname !== '/kalenda_ordinatio_preview') {
  throw new Error('Die Preview-Seed-Datenbank fehlt.');
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
try {
  const { kind } = await previewContext(db, { seed: true });
  console.log('Preview-Termin eingerichtet: ' + kind.slug);
} finally {
  await db.$disconnect();
}
