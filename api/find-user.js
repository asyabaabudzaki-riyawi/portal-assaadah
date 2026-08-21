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
    const body =
      typeof req.body === 'string'
        ? JSON.parse(req.body)
        : req.body || {};

    const role = String(body.role || '').trim();
    const identifier = String(body.identifier || '').trim();

    console.log('========== LOGIN REQUEST ==========');
    console.log('role:', role);
    console.log('identifier:', identifier);

    if (!role || !identifier) {
      return res.status(400).json({
        error: 'role dan identifier wajib diisi.',
      });
    }

    const supabaseUrl =
      process.env.VITE_SUPABASE_URL ||
      process.env.SUPABASE_URL ||
      process.env.NEXT_PUBLIC_SUPABASE_URL;

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY;

    console.log('SUPABASE_URL EXISTS:', !!supabaseUrl);
    console.log('SERVICE_ROLE_KEY EXISTS:', !!serviceRoleKey);

    if (!supabaseUrl || !serviceRoleKey) {
      return res.status(500).json({
        error: 'Konfigurasi Supabase belum lengkap.',
      });
    }

    const supabase = createClient(
      supabaseUrl,
      serviceRoleKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );

    // Cari user di public.users
    const { data: pubData, error: pubError } =
      await supabase
        .from('users')
        .select('*')
        .eq('role', role);

    console.log('========== USERS QUERY ==========');
    console.log('pubError:', pubError);
    console.log(
      'pubData:',
      JSON.stringify(pubData, null, 2)
    );

    if (!pubError && pubData && pubData.length > 0) {
      let found = null;

      if (role === 'wali') {
        found = pubData.find(
          (u) =>
            String(u.nomor_wa || '').trim() ===
            identifier.trim()
        );
      } else {
        found = pubData.find(
          (u) =>
            String(u.username || '').trim() ===
            identifier.trim()
        );
      }

      console.log(
        'found:',
        JSON.stringify(found, null, 2)
      );

      if (found) {
        console.log('✅ USER FOUND IN public.users');

        // The profile table may not contain email. Resolve it from Auth so the
        // client can sign in with the password without exposing service keys.
        if (!found.email) {
          const { data: authData, error: authError } =
            await supabase.auth.admin.listUsers({ perPage: 1000 });

          if (!authError && authData?.users) {
            const foundAuth = authData.users.find((authUser) => {
              const metadata =
                authUser.user_metadata ||
                authUser.raw_user_meta_data ||
                {};

              const sameProfile =
                found.id && String(authUser.id) === String(found.id);
              const sameIdentifier =
                String(metadata.role || '') === role &&
                String(
                  role === 'wali' ? metadata.nomor_wa : metadata.username
                ).trim() === identifier.trim();

              return sameProfile || sameIdentifier;
            });

            if (foundAuth?.email) {
              found = {
                ...found,
                id: foundAuth.id,
                email: foundAuth.email,
              };
            }
          }
        }

        return res.status(200).json({
          user: found,
        });
      }

      console.log('❌ USER NOT FOUND IN public.users');
    }

    // Fallback auth.users
    try {
      console.log('========== AUTH FALLBACK ==========');

      if (
        supabase.auth &&
        supabase.auth.admin &&
        typeof supabase.auth.admin.listUsers === 'function'
      ) {
        const { data: listData, error: listErr } =
          await supabase.auth.admin.listUsers({
            perPage: 1000,
          });

        console.log('listErr:', listErr);

        if (
          !listErr &&
          listData &&
          listData.users &&
          listData.users.length > 0
        ) {
          console.log(
            'auth users count:',
            listData.users.length
          );

          const foundAuth = listData.users.find((a) => {
            const meta =
              a.user_metadata ||
              a.raw_user_meta_data ||
              {};

            const roleInMeta =
              (meta && meta.role) || '';

            if (String(roleInMeta) !== String(role)) {
              return false;
            }

            if (role === 'wali') {
              return (
                String(meta.nomor_wa || '') ===
                identifier
              );
            }

            return (
              String(meta.username || '') ===
              identifier
            );
          });

          console.log(
            'foundAuth:',
            JSON.stringify(foundAuth, null, 2)
          );

          if (foundAuth) {
            const userObj = {
              id: foundAuth.id,
              email: foundAuth.email || null,
              nama:
                foundAuth.user_metadata?.nama ||
                foundAuth.raw_user_meta_data?.nama ||
                '',
              role,
            };

            console.log(
              '✅ USER FOUND IN auth.users'
            );

            return res.status(200).json({
              user: userObj,
            });
          }
        }
      }
    } catch (e) {
      console.warn(
        'admin.listUsers failed:',
        e?.message
      );
    }

    console.log('❌ USER NOT FOUND ANYWHERE');
        return res.status(404).json({
      error: 'not_found',
    });

  } catch (err) {
    console.error(
      'find-user API error:',
      err
    );

    return res.status(500).json({
      error:
        err?.message || 'server error',
    });
  }
}