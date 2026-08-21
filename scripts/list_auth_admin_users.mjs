import { createClient } from '@supabase/supabase-js';

async function run() {
  const supabaseUrl = process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) { console.error('env missing'); process.exit(1); }
  const sb = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession:false } });
  try {
    const { data, error } = await sb.auth.admin.listUsers({ perPage: 10 });
    if (error) { console.error('error', error); process.exit(1); }
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('exception', err);
  }
}
run();
