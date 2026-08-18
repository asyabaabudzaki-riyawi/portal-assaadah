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
    const rawEmail = body.email;
    const email = rawEmail ? String(rawEmail).trim() : '';
    const password = String(body.password || '').trim();
    const nama = String(body.nama || '').trim();
    const role = String(body.role || '').trim();
    const username = String(body.username || '').trim();
    const nomorWa = String(body.nomor_wa || '').trim();

    // email is now optional; password, nama, role are required
    if (!password || !nama || !role) {
      return res.status(400).json({ error: 'Password, nama, dan role wajib diisi.' });
    }

    // validate email only if provided
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Format email tidak valid.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter.' });
    }

    if ((role === 'admin' || role === 'ustadz') && !username) {
      return res.status(400).json({ error: 'Username wajib diisi untuk admin dan ustadz.' });
    }

    if (role === 'wali' && !nomorWa) {
      return res.status(400).json({ error: 'Nomor WhatsApp wajib diisi untuk wali.' });
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return res.status(500).json({
        error:
          'Konfigurasi Supabase belum lengkap. Tambahkan VITE_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di Vercel Project Settings > Environment Variables.',
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    // If email not provided, generate a placeholder email so Supabase Auth can create a user.
    const identifierPart = (username || nomorWa || nama || 'user')
      .toString()
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9_\-\.]/g, '')
      .toLowerCase();

    const emailToUse = email || `${role}.${identifierPart}.${Date.now()}@noemail.local`;

    const { data: createdUser, error: createUserError } = await supabase.auth.admin.createUser({
      email: emailToUse,
      password,
      email_confirm: true,
      user_metadata: {
        nama,
        role,
        username: role === 'wali' ? null : username,
        nomor_wa: role === 'wali' ? nomorWa : null,
      },
    });

    if (createUserError) {
      return res.status(400).json({ error: createUserError.message });
    }

    // Prepare profile payload WITHOUT 'email' since some schemas don't include that column
    const profilePayload = {
      id: createdUser.user.id,
      nama,
      role,
      username: role === 'wali' ? null : username,
      nomor_wa: role === 'wali' ? nomorWa : null,
    };

    let profileError = null;

    try {
      const profileResult = await supabase.from('users').upsert([profilePayload], { onConflict: 'id' });
      profileError = profileResult.error;
    } catch (insertError) {
      profileError = insertError;
    }

    if (profileError) {
      const message = String(profileError.message || profileError.error || 'Gagal menyimpan profil user.');
      // If failure mentions missing column or schema issues, try a minimal fallback without optional fields
      if (message.toLowerCase().includes('column') || message.toLowerCase().includes('does not exist')) {
        const minimalPayload = { id: createdUser.user.id, nama, role };
        const fallbackResult = await supabase.from('users').upsert([minimalPayload], { onConflict: 'id' });
        if (fallbackResult.error) {
          return res.status(400).json({ error: fallbackResult.error.message || 'Gagal menyimpan profil user.' });
        }
      } else {
        return res.status(400).json({ error: message });
      }
    }

    return res.status(200).json({
      success: true,
      user: {
        id: createdUser.user.id,
        email: emailToUse,
        nama,
        role,
      },
    });
  } catch (error) {
    console.error('create-user API error:', error);
    const detail = error instanceof Error ? error.message : 'Terjadi kesalahan server saat membuat user.';
    return res.status(500).json({ error: detail });
  }
}
