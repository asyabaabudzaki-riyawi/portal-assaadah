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

    // Try to find or create a profile in the users table without assuming its schema.
    // Many projects rely on the auth trigger to create the users row; attempt to detect it first.
    try {
      // 1) Try to fetch by id (some schemas expect uuid id). Wrap in try/catch because type mismatches may throw.
      let existing = null;
      try {
        const sel = await supabase.from('users').select('*').eq('id', createdUser.user.id).maybeSingle();
        if (!sel.error) existing = sel.data;
      } catch (e) {
        // ignore selection error (likely type mismatch)
        existing = null;
      }

      // 2) If not found, try fetch by email if possible
      if (!existing) {
        try {
          const selByEmail = await supabase.from('users').select('*').eq('email', emailToUse).maybeSingle();
          if (!selByEmail.error) existing = selByEmail.data;
        } catch (e) {
          existing = null;
        }
      }

      // 3) If still not found, try insert without specifying id (let DB assign). Build payload only with likely columns.
      if (!existing) {
        const insertPayload = { nama, role };
        if (username) insertPayload.username = username;
        if (nomorWa) insertPayload.nomor_wa = nomorWa;
        // include email only if caller explicitly provided one
        if (rawEmail) insertPayload.email = emailToUse;

        let inserted = false;

        try {
          const ins = await supabase.from('users').insert([insertPayload]);
          if (!ins.error) inserted = true;
        } catch (e) {
          // ignore
        }

        // If insert failed due to schema expecting a different auth id column (e.g., id is bigint), try common auth-id columns
        if (!inserted) {
          const authCols = ['auth_id', 'auth_user_id', 'user_id', 'uid'];
          for (const col of authCols) {
            const payloadWithAuth = { ...insertPayload, [col]: createdUser.user.id };
            try {
              const ins2 = await supabase.from('users').insert([payloadWithAuth]);
              if (!ins2.error) {
                inserted = true;
                break;
              }
            } catch (e) {
              // ignore and try next
            }
          }
        }

        // Final fallback: try minimal payload (nama, role) without any extra columns
        if (!inserted) {
          try {
            const ins3 = await supabase.from('users').insert([{ nama, role }]);
            if (!ins3.error) inserted = true;
          } catch (e) {
            // ignore
          }
        }
      }
    } catch (profileFlowErr) {
      console.warn('Non-fatal: users table sync issue:', profileFlowErr.message || profileFlowErr);
      // do not fail the whole request because of users table issues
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
