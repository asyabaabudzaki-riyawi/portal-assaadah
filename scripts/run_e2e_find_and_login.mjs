import handlerFind from '../api/find-user.js';
import handlerCreate from '../api/create-user.js';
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

async function run() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Required env vars missing: VITE_SUPABASE_URL/SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
    process.exit(1);
  }

  console.log('Using Supabase URL:', supabaseUrl);

  // Create test wali using create-user handler
  const testNomor = '+6281999999000';
  const testPassword = 'secret123';

  console.log('\n--- Create test wali via API ---');
  const reqCreate = makeReq({ nama: 'E2E Wali', role: 'wali', nomor_wa: testNomor, password: testPassword });
  const resCreate = makeRes();
  await handlerCreate(reqCreate, resCreate);
  const created = resCreate._last;
  if (!created || created.status !== 200 || !created.body?.user?.id) {
    console.error('Create user failed:', created && created.body);
    process.exit(2);
  }

  const createdId = created.body.user.id;
  const createdEmail = created.body.user.email;
  console.log('Created user id:', createdId, 'email:', createdEmail);

  // Call find-user handler
  console.log('\n--- Call find-user API ---');
  const reqFind = makeReq({ role: 'wali', identifier: testNomor });
  const resFind = makeRes();
  await handlerFind(reqFind, resFind);
  const found = resFind._last;
  if (!found || found.status !== 200 || !found.body?.user) {
    console.error('Find-user failed:', found && found.body);
    process.exit(3);
  }

  console.log('find-user result:', JSON.stringify(found.body.user, null, 2));

  // Try sign-in with password (using supabase client)
  console.log('\n--- Try signInWithPassword (server-side) ---');
  const sb = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession:false } });
  try {
    const { data: signData, error: signErr } = await sb.auth.signInWithPassword({ email: createdEmail, password: testPassword });
    if (signErr) {
      console.error('signInWithPassword failed:', signErr.message || signErr);
      process.exit(4);
    }

    console.log('signInWithPassword success, user id:', signData.user?.id);

    // Cleanup: delete users table row and auth user
    console.log('\nCleaning up: delete user from users table and auth');
    try {
      await sb.from('users').delete().eq('id', createdId);
    } catch (e) {
      // ignore
    }
    try {
      await sb.auth.admin.deleteUser(createdId);
    } catch (e) {
      // ignore
    }

    console.log('\nE2E test passed.');
  } catch (err) {
    console.error('Error during sign-in:', err);
    process.exit(5);
  }
}

run().catch((err) => {
  console.error('Unhandled error in E2E test:', err);
  process.exit(1);
});
