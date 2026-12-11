import 'dotenv/config';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@tally/core';

const connectionString = process.env.POSTGRES_URL;

if (!connectionString) {
    throw new Error('POSTGRES_URL environment variable is not set.');
}

// A stalled connection fails fast and does not hang requests. The connect wait matches the 2 s that Prisma
// waits to start a transaction, and a query gets more time than Prisma's 5 s transaction limit.
const pool = new Pool({ connectionString, connectionTimeoutMillis: 2_000, query_timeout: 15_000 });
const adapter = new PrismaPg(pool, { disposeExternalPool: true });

const prisma = new PrismaClient({ adapter });

export default prisma;
