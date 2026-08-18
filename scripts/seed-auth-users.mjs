import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('Missing required env vars: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
});

const usersToSeed = [
  {
    email: 'admin@rumahassaadah.test',
    password: 'Admin123!',
    nama: 'Admin Utama',
    role: 'admin',
    username: 'admin_ra',
    nomor_wa: null,
  },
  {
    email: 'ustadz.tahsin@rumahassaadah.test',
    password: 'Ustadz123!',
    nama: 'Ustadz Ahmad',
    role: 'ustadz',
    username: 'ustadz_tahsin',
    nomor_wa: null,
  },
  {
    email: 'wali.daffa@rumahassaadah.test',
    password: 'Wali123!',
    nama: 'Bapak Daffa',
    role: 'wali',
    username: null,
    nomor_wa: '081234567890',
  },
  {
    email: 'wali.nabila@rumahassaadah.test',
    password: 'Wali123!',
    nama: 'Ibu Nabila',
    role: 'wali',
    username: null,
    nomor_wa: '081298765432',
  },
];

async function ensureUserProfile({ id, email, nama, role, username, nomor_wa }) {
  const { error } = await supabase
    .from('users')
    .upsert(
      [
        {
          id,
          email,
          nama,
          role,
          username,
          nomor_wa,
          aktif: true,
        },
      ],
      { onConflict: 'id' }
    );

  if (error) {
    throw error;
  }
}

async function main() {
  for (const user of usersToSeed) {
    const { data: authUser, error: authError } = await supabase.auth.admin.createUser({
      email: user.email,
      password: user.password,
      email_confirm: true,
      user_metadata: {
        nama: user.nama,
        role: user.role,
        username: user.username,
        nomor_wa: user.nomor_wa,
      },
    });

    if (authError) {
      console.error(`Gagal buat auth user: ${user.email}`);
      console.error(authError.message);
      continue;
    }

    await ensureUserProfile({
      id: authUser.user.id,
      email: user.email,
      nama: user.nama,
      role: user.role,
      username: user.username,
      nomor_wa: user.nomor_wa,
    });

    console.log(`Created ${user.role}: ${user.email}`);
  }

  console.log('Seeding auth users selesai.');
}

main().catch((error) => {
  console.error('Seeding failed:', error);
  process.exit(1);
});
