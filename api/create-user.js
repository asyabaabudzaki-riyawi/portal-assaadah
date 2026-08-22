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
    const namaSantri = String(body.nama_santri || body.namaSantri || '').trim();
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

    if (role === 'wali' && !namaSantri) {
      return res.status(400).json({ error: 'Nama santri wajib diisi untuk registrasi wali baru.' });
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

    // Wali accounts use Supabase phone Auth; other roles keep an internal email.
    const identifierPart = (username || nomorWa || nama || 'user')
      .toString()
      .trim()
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9_.-]/g, '')
      .toLowerCase();

    const normalizedPhone =
      nomorWa && nomorWa.startsWith('+')
        ? nomorWa
        : nomorWa?.startsWith('0')
          ? `+62${nomorWa.slice(1)}`
          : nomorWa;
    const emailToUse = email || `${role}.${identifierPart}.${Date.now()}@noemail.local`;
    const authPayload = {
      password,
      ...(role === 'wali'
        ? { phone: normalizedPhone, phone_confirm: true }
        : { email: emailToUse, email_confirm: true }),
      user_metadata: {
        nama,
        role,
        username: role === 'wali' ? null : username,
        nomor_wa: role === 'wali' ? nomorWa : null,
      },
    };
    const { data: createdUser, error: createUserError } =
      await supabase.auth.admin.createUser(authPayload);

    if (createUserError) {
      return res.status(400).json({ error: createUserError.message });
    }

    // Try to find or create a profile in the users table without assuming its schema.
    // Many projects rely on the auth trigger to create the users row; attempt to detect it first.
    try {
      // Link the profile to the Auth UUID; public.users.id is an independent int8 key.
      let existing = null;
      try {
        const sel = await supabase.from('users').select('*').eq('auth_id', createdUser.user.id).maybeSingle();
        if (!sel.error) existing = sel.data;
      } catch {
        // ignore selection error (likely type mismatch)
        existing = null;
      }

      if (!existing) {
        const matchColumn = role === 'wali' ? 'nomor_wa' : 'nama';
        const matchValue = role === 'wali' ? nomorWa : nama;
        const sel = await supabase
          .from('users')
          .select('*')
          .eq(matchColumn, matchValue)
          .maybeSingle();
        if (!sel.error) existing = sel.data;
      }

      if (existing) {
        const { error: mappingError } = await supabase
          .from('users')
          .update({ auth_id: createdUser.user.id })
          .eq('id', existing.id);
        if (mappingError) throw mappingError;
      }

      // Insert only columns from the existing profile schema.
      let profileRow = existing;
      if (!profileRow) {
        const insertPayload = {
          nama,
          role,
          auth_id: createdUser.user.id,
        };
        if (username) insertPayload.username = username;
        // Older schemas incorrectly require nomor_wa for every role. Use the
        // username only as a compatibility value until the SQL migration is run.
        if (nomorWa) {
          insertPayload.nomor_wa = nomorWa;
        } else if (role !== 'wali' && username) {
          insertPayload.nomor_wa = username;
        }
        const { data: inserted, error: insertError } = await supabase
          .from('users')
          .insert([insertPayload])
          .select()
          .single();
        if (insertError) throw insertError;
        profileRow = inserted;
      }

      if (role === 'wali' && namaSantri && profileRow?.id) {
        const santriPayload = {
          nama: namaSantri,
          wali_id: profileRow.id,
          kelas: 'Tahsin',
          alamat: 'Belum diisi',
          program: 'Al-Quran',
          program_kelas: ['Tahsin'],
        };

        try {
          await supabase.from('santri').insert([santriPayload]);
        } catch {
          // Ignore if the legacy schema doesn't yet support all optional columns.
        }
      }
    } catch (profileFlowErr) {
      console.error('users profile mapping failed:', profileFlowErr);
      throw profileFlowErr;
    }

    return res.status(200).json({
      success: true,
      user: {
        id: createdUser.user.id,
        email: createdUser.user.email || null,
        phone: createdUser.user.phone || normalizedPhone || null,
        nama,
        role,
      },
    });
  } catch (error) {
    console.error('create-user API error:', error);
    const detail = error instanceof Error ? error.message : 'Terjadi kesalahan server saat membuat user.';
    if (detail.includes('users') && detail.includes('password') && detail.includes('not-null')) {
      return res.status(500).json({
        error:
          'Skema Supabase masih mewajibkan users.password. Jalankan supabase/admin-access.sql agar password dikelola Supabase Auth.',
      });
    }
    return res.status(500).json({ error: detail });
  }
}
