import { createClient } from '@supabase/supabase-js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const role = String(body.role || '').trim().toLowerCase();
    const identifier = String(body.identifier || '').trim();
    const password = String(body.password || '');
    const supabaseUrl =
      process.env.VITE_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const anonKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY;

    if (!role || !identifier || !password) {
      return res.status(400).json({ error: 'Role, username/nomor WA, dan password wajib diisi.' });
    }

    if (!supabaseUrl || !serviceRoleKey || !anonKey) {
      return res.status(500).json({ error: 'Konfigurasi Supabase belum lengkap.' });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const normalizePhone = (phone) =>
      String(phone || '').replace(/\D/g, '').replace(/^62/, '0');
    const normalizedIdentifier =
      role === 'wali' ? normalizePhone(identifier) : identifier.toLowerCase();

    const { data: profiles, error: profileListError } = await admin
      .from('users')
      .select('*')
      .eq('role', role);
    if (profileListError) throw profileListError;

    const profile = (profiles || []).find((item) => {
      const value = role === 'wali' ? item.nomor_wa : item.username;
      return role === 'wali'
        ? normalizePhone(value) === normalizedIdentifier
        : String(value || '').trim().toLowerCase() === normalizedIdentifier;
    });

    const { data: authData, error: authListError } =
      await admin.auth.admin.listUsers({ perPage: 1000 });
    if (authListError) throw authListError;

    const authUser = (authData?.users || []).find((item) => {
      const metadata = item.user_metadata || item.raw_user_meta_data || {};
      const metadataIdentifier =
        role === 'wali' ? metadata.nomor_wa : metadata.username;
      const sameProfile = profile?.auth_id &&
        String(item.id) === String(profile.auth_id);
      const sameMetadata =
        String(metadata.role || '').trim().toLowerCase() === role &&
        (role === 'wali'
          ? normalizePhone(metadataIdentifier) === normalizedIdentifier
          : String(metadataIdentifier || '').trim().toLowerCase() === normalizedIdentifier);
      const samePhone =
        role === 'wali' &&
        normalizePhone(item.phone) === normalizedIdentifier;
      return sameProfile || sameMetadata || samePhone;
    });

    const authIdentifier =
      role === 'wali'
        ? authUser?.phone || authUser?.email
        : authUser?.email;
    if (!profile) {
      return res.status(404).json({
        error: `User ${role} dengan ${role === 'wali' ? 'nomor WhatsApp' : 'username'} tersebut tidak ditemukan di public.users.`,
      });
    }

    if (!authUser) {
      return res.status(404).json({
        error: 'Profil ditemukan, tetapi auth_id belum terhubung ke Authentication > Users.',
      });
    }

    if (!authIdentifier) {
      return res.status(404).json({
        error: 'Akun Auth user belum memiliki nomor telepon atau email internal.',
      });
    }

    if (!profile.auth_id) {
      const { error: mappingError } = await admin
        .from('users')
        .update({ auth_id: authUser.id })
        .eq('id', profile.id);
      if (mappingError) throw mappingError;
      profile.auth_id = authUser.id;
    }

    if (!profile) {
      return res.status(404).json({
        error: 'Profil public.users belum terhubung dengan akun Auth ini.',
      });
    }

    const client = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const credentials =
      role === 'wali' && authUser.phone
        ? { phone: authIdentifier, password }
        : { email: authIdentifier, password };
    const { data: signInData, error: signInError } =
      await client.auth.signInWithPassword(credentials);

    if (signInError) {
      return res.status(401).json({ error: 'Username/nomor WA atau password salah.' });
    }

    return res.status(200).json({
      session: signInData.session,
      user: {
        ...(profile || {}),
        id: authUser.id,
        role,
        nama:
          profile?.nama ||
          authUser.user_metadata?.nama ||
          authUser.raw_user_meta_data?.nama ||
          '',
      },
    });
  } catch (error) {
    console.error('login-user API error:', error);
    return res.status(500).json({ error: 'Terjadi kesalahan server saat login.' });
  }
}
