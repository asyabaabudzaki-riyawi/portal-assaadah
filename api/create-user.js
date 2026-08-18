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
    const { email, password, nama, role, username, nomor_wa } = req.body || {};

    if (!email || !password || !nama || !role) {
      return res.status(400).json({ error: 'Email, password, nama, dan role wajib diisi.' });
    }

    if ((role === 'admin' || role === 'ustadz') && !username) {
      return res.status(400).json({ error: 'Username wajib diisi untuk admin dan ustadz.' });
    }

    if (role === 'wali' && !nomor_wa) {
      return res.status(400).json({ error: 'Nomor WhatsApp wajib diisi untuk wali.' });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return res.status(500).json({
        error: 'Konfigurasi Supabase belum lengkap. Pastikan VITE_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY tersedia di Vercel.',
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const { data: createdUser, error: createUserError } = await supabase.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        nama,
        role,
        username: role === 'wali' ? null : username,
        nomor_wa: role === 'wali' ? nomor_wa : null,
      },
    });

    if (createUserError) {
      return res.status(400).json({ error: createUserError.message });
    }

    const { error: profileError } = await supabase.from('users').upsert(
      [
        {
          id: createdUser.user.id,
          email,
          nama,
          role,
          username: role === 'wali' ? null : username,
          nomor_wa: role === 'wali' ? nomor_wa : null,
          aktif: true,
        },
      ],
      { onConflict: 'id' }
    );

    if (profileError) {
      return res.status(400).json({ error: profileError.message });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: createdUser.user.id,
        email,
        nama,
        role,
      },
    });
  } catch (error) {
    console.error('create-user API error:', error);
    return res.status(500).json({ error: 'Terjadi kesalahan server saat membuat user.' });
  }
}
