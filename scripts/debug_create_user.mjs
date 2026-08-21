import { createClient } from '@supabase/supabase-js';

async function run() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('env missing'); process.exit(1);
  }
  const sb = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession:false } });
  try {
    const res = await sb.auth.admin.createUser({
      email: `test.${Date.now()}@noemail.local`,
      password: 'secret123',
      email_confirm: true,
      user_metadata: { nama: 'dbg', role: 'wali' }
    });
    console.log('createUser result:', JSON.stringify(res, null, 2));
  } catch (err) {
    console.error('exception:', err);
  }
}
run();
