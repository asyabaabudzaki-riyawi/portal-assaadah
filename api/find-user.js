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

    // Fetch rows for the role, then match identifier in-memory to avoid referencing missing columns
    const { data, error } = await supabase.from('users').select('*').eq('role', role);

    if (error) {
      return res.status(400).json({ error: error.message });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({ error: 'not_found' });
    }

    let found = null;
    if (role === 'wali') {
      found = data.find((u) => String(u.nomor_wa || '') === identifier);
    } else {
      found = data.find((u) => String(u.username || '') === identifier);
    }

    if (!found) {
      return res.status(404).json({ error: 'not_found' });
    }

    return res.status(200).json({ user: found });
  } catch (err) {
    console.error('find-user API error:', err);
    return res.status(500).json({ error: (err && err.message) || 'server error' });
  }
}
