import { Pool } from 'pg';

export const records = new Pool({ connectionString: process.env.RECORDS_DATABASE_URL });
