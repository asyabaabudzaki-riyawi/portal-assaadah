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
      const { data: authRows, error: authErr } = await supabase.from('auth.users').select('id, email, raw_user_meta_data').order('created_at', { ascending: false }).limit(1000);
      if (!authErr && authRows && authRows.length > 0) {
        const foundAuth = authRows.find((a) => {
          const meta = a.raw_user_meta_data || {};
          const metaRole = meta.role || meta.role === undefined ? meta.role : (meta.role);
          // meta may be object or string; coerce
          const roleInMeta = (typeof meta === 'object' ? (meta.role || '') : (meta?.role || '')) || '';
          if ((String(roleInMeta) !== String(role))) return false;
          if (role === 'wali') {
            const metaNomor = typeof meta === 'object' ? meta.nomor_wa || '' : (meta?.nomor_wa || '');
            return String(metaNomor) === identifier;
          } else {
            const metaUsername = typeof meta === 'object' ? meta.username || '' : (meta?.username || '');
            return String(metaUsername) === identifier;
          }
        });
        if (foundAuth) {
          // return a simplified user object
          const userObj = {
            id: foundAuth.id,
            email: foundAuth.email,
            nama: (foundAuth.raw_user_meta_data && foundAuth.raw_user_meta_data.nama) || '',
            role,
          };
          return res.status(200).json({ user: userObj });
        }
      }
    } catch (e) {
      // ignore auth.users read errors
    }

    return res.status(404).json({ error: 'not_found' });
  } catch (err) {
    console.error('find-user API error:', err);
    return res.status(500).json({ error: (err && err.message) || 'server error' });
  }
}
