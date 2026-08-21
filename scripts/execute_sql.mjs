import fs from 'fs';
import { Client } from 'pg';

async function run() {
  const conn = process.env.DB_CONN;
  if (!conn) {
    console.error('DB_CONN environment variable not set.');
    process.exit(2);
  }

  const sql = fs.readFileSync(new URL('../supabase/add-auth-id-mapping.sql', import.meta.url), 'utf8');

  const client = new Client({ connectionString: conn });
  try {
    await client.connect();
    console.log('Connected to DB. Executing SQL...');
    const res = await client.query(sql);
    console.log('SQL executed successfully. Result:', res && res.command ? res.command : 'OK');
  } catch (err) {
    console.error('SQL execution error:', err.message || err);
    process.exitCode = 3;
  } finally {
    await client.end();
  }
}

run();
