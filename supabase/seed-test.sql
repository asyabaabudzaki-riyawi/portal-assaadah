-- Seed data untuk testing production
-- Catatan:
-- 1. Buat user lewat Supabase Auth terlebih dahulu agar auth.users.id ada.
-- 2. Ganti uuid di bawah dengan id auth.users yang benar.
-- 3. Jalankan file ini di Supabase SQL Editor.

insert into public.users (id, email, username, nomor_wa, nama, role, aktif)
values
  ('11111111-1111-4111-8111-111111111111', 'admin@rumahassaadah.test', 'admin_ra', null, 'Admin Utama', 'admin', true),
  ('22222222-2222-4222-8222-222222222222', 'ustadz1@rumahassaadah.test', 'ustadz_tahsin', null, 'Ustadz Ahmad', 'ustadz', true),
  ('33333333-3333-4333-8333-333333333333', 'wali1@rumahassaadah.test', null, '081234567890', 'Bapak Daffa', 'wali', true),
  ('44444444-4444-4444-8444-444444444444', 'wali2@rumahassaadah.test', null, '081298765432', 'Ibu Nabila', 'wali', true)
on conflict (id) do update
set email = excluded.email,
    username = excluded.username,
    nomor_wa = excluded.nomor_wa,
    nama = excluded.nama,
    role = excluded.role,
    aktif = excluded.aktif;

insert into public.santri (nama, kelas, alamat, wali_id, created_by)
values
  ('Daffa', 'Tahsin Al-Qur''an', 'Jl. Melati No. 10', '33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111'),
  ('Nabila', 'Tahfizh Al-Qur''an', 'Jl. Kenanga No. 12', '44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111'),
  ('Siti', 'Aisar', 'Jl. Mawar No. 7', null, '11111111-1111-4111-8111-111111111111'),
  ('Rafi', '1', 'Jl. Cempaka No. 3', '33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111'),
  ('Zahra', '2', 'Jl. Dahlia No. 5', '44444444-4444-4444-8444-444444444444', '11111111-1111-4111-8111-111111111111')
on conflict do nothing;

insert into public.hafalan (santri_id, nama, surah, ayat, total_ayat, status, tanggal, created_by)
values
  ((select id from public.santri where nama = 'Daffa' limit 1), 'Daffa', 'Al-Fatihah', 7, 7, 'Selesai', current_date, '11111111-1111-4111-8111-111111111111'),
  ((select id from public.santri where nama = 'Nabila' limit 1), 'Nabila', 'Al-Mulk', 15, 30, 'Proses', current_date - 1, '11111111-1111-4111-8111-111111111111'),
  ((select id from public.santri where nama = 'Siti' limit 1), 'Siti', 'An-Naba', 8, 40, 'Baru', current_date - 2, '11111111-1111-4111-8111-111111111111'),
  ((select id from public.santri where nama = 'Rafi' limit 1), 'Rafi', 'Az-Zalzalah', 8, 8, 'Selesai', current_date - 3, '11111111-1111-4111-8111-111111111111')
on conflict do nothing;

-- Optional: untuk mengubah user ke role Wali dengan nomor WA, gunakan:
-- update public.users set nomor_wa = '081234567890', username = null where email = 'wali1@rumahassaadah.test';
