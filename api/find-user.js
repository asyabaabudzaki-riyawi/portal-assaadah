import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const role = String(body.role || '').trim();
    const identifier = String(body.identifier || '').trim();

    if (!role || !identifier) {
      return res.status(400).json({ error: 'role dan identifier wajib diisi.' });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return res.status(500).json({ error: 'Konfigurasi Supabase belum lengkap.' });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // First, try matching in public.users (if present)
    const { data: pubData, error: pubError } = await supabase.from('users').select('*').eq('role', role);
    if (!pubError && pubData && pubData.length > 0) {
      let found = null;
      if (role === 'wali') {
        found = pubData.find((u) => String(u.nomor_wa || '') === identifier);
      } else {
        found = pubData.find((u) => String(u.username || '') === identifier);
      }
      if (found) return res.status(200).json({ user: found });
    }

    // Fallback: search auth.users (raw_user_meta_data) for matching role + identifier
    try {
      // Use admin.listUsers via the JS client (safer than querying auth.users table via REST)
      if (supabase.auth && supabase.auth.admin && typeof supabase.auth.admin.listUsers === 'function') {
        const { data: listData, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
        if (!listErr && listData && listData.users && listData.users.length > 0) {
          const foundAuth = listData.users.find((a) => {
            const meta = a.user_metadata || a.raw_user_meta_data || {};
            const roleInMeta = (meta && (meta.role || '')) || '';
            if (String(roleInMeta) !== String(role)) return false;
            if (role === 'wali') {
              const metaNomor = meta ? (meta.nomor_wa || '') : '';
              return String(metaNomor) === identifier;
            } else {
              const metaUsername = meta ? (meta.username || '') : '';
              return String(metaUsername) === identifier;
            }
          });
          if (foundAuth) {
            const userObj = {
              id: foundAuth.id || (foundAuth.user && foundAuth.user.id) || null,
              email: (foundAuth.email || (foundAuth.user && foundAuth.user.email)) || null,
              nama: (foundAuth.user_metadata && foundAuth.user_metadata.nama) || (foundAuth.raw_user_meta_data && foundAuth.raw_user_meta_data.nama) || '',
              role,
            };
            return res.status(200).json({ user: userObj });
          }
        }
      }
    } catch (e) {
      // ignore admin.listUsers errors
      console.warn('admin.listUsers failed in find-user fallback:', e && e.message);
    }

    return res.status(404).json({ error: 'not_found' });
  } catch (err) {
    console.error('find-user API error:', err);
    return res.status(500).json({ error: (err && err.message) || 'server error' });
  }
}
