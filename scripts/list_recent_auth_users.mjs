import { createClient } from '@supabase/supabase-js';

async function run() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) { console.error('env missing'); process.exit(1); }
  const sb = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession:false } });
  const { data, error } = await sb.from('auth.users').select('id, email, raw_user_meta_data, created_at').order('created_at', { ascending: false }).limit(10);
  if (error) { console.error('error', error); process.exit(1); }
  console.log(JSON.stringify(data, null, 2));
}
run();
