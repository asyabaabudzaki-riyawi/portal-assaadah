import handler from '../api/create-user.js';
import { createClient } from '@supabase/supabase-js';

function makeReq(body) {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

function makeRes() {
  let statusCode = 200;
  return {
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      console.log('API RESPONSE (status', statusCode + '):', JSON.stringify(payload, null, 2));
      this._last = { status: statusCode, body: payload };
      return payload;
    },
    _last: null,
  };
}

async function queryUsersTable(supabaseUrl, serviceKey, id) {
  const sb = createClient(supabaseUrl, serviceKey);
  try {
    const { data, error } = await sb.from('users').select('*').eq('id', id).maybeSingle();
    if (error) {
      console.error('Error querying users table:', error.message || error);
      return null;
    }
    return data;
  } catch (err) {
    console.error('Exception querying users table:', err.message || err);
    return null;
  }
}

async function run() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Required env vars missing: VITE_SUPABASE_URL/SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  console.log('Using Supabase URL:', supabaseUrl);

  // Test 1: create wali without email
  const body1 = {
    nama: 'E2E Test Wali',
    role: 'wali',
    nomor_wa: '+628111222333',
    password: 'secret123',
  };

  console.log('\n--- Test 1: create wali without email ---');
  const req1 = makeReq(body1);
  const res1 = makeRes();

  await handler(req1, res1);

  const result1 = res1._last;
  if (!result1 || result1.status !== 200 || !result1.body?.user?.id) {
    console.error('Create wali test failed or did not return created user.');
    process.exitCode = 2;
    return;
  }

  const createdId = result1.body.user.id;
  console.log('Created user id:', createdId);

  // Verify users table entry
  const userRow = await queryUsersTable(supabaseUrl, serviceRoleKey, createdId);
  if (!userRow) {
    console.error('User row not found in users table for id', createdId);
    process.exitCode = 3;
    return;
  }

  console.log('User row from users table:', JSON.stringify(userRow, null, 2));

  // Basic checks
  if (String(userRow.role) !== 'wali') {
    console.error('User role mismatch:', userRow.role);
    process.exitCode = 4;
    return;
  }

  if (!userRow.nomor_wa) {
    console.error('nomor_wa missing in users table row');
    process.exitCode = 5;
    return;
  }

  console.log('\nTest 1 passed: wali created and users table has expected data.');

  // Cleanup: delete user from auth and users table to avoid test pollution
  console.log('\nCleaning up: removing created user (auth + users table if possible)');
  try {
    const sb = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });
    // delete from users table
    await sb.from('users').delete().eq('id', createdId);
    // delete auth user
    try {
      await sb.auth.admin.deleteUser(createdId);
      console.log('Deleted auth user and users row.');
    } catch (delErr) {
      console.warn('Warning: failed to delete auth user via admin.deleteUser:', delErr.message || delErr);
    }
  } catch (cleanupErr) {
    console.error('Cleanup error:', cleanupErr.message || cleanupErr);
  }
}

run().catch((err) => {
  console.error('Unhandled error in test:', err);
  process.exit(1);
});
