import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { gymCheckContext } from './seed.mjs';

const connectionString = process.env.DATABASE_URL;
const url = new URL(connectionString);
const schema = url.searchParams.get('schema') ?? 'public';
if (!((url.pathname === '/kalenda_ordinatio_preview' && schema === 'public')
  || (schema === 'ordinatio' && url.pathname === '/neondb'))) {
  throw new Error('Gym-Check: Zielschema ist nicht freigegeben.');
}
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }, { schema }) });
try {
  await gymCheckContext(db, { seed: true });
  console.log('Gym-Check initialisiert.');
} finally {
  await db.$disconnect();
}
