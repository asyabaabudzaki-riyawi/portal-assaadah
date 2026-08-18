# Rumah As-Sa'adah Portal

Aplikasi dashboard untuk portal pondok/sekolah Qur'an dengan login multi-role:
- admin
- ustadz
- wali santri

## Setup environment

Salin file `.env.example` menjadi `.env.local` lalu isi nilai yang sesuai:

```bash
cp .env.example .env.local
```

Contoh isi `.env.local`:

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_APP_NAME=Rumah As-Sa'adah
VITE_APP_URL=https://your-app.vercel.app
```

## Supabase Auth + RLS

Login sekarang menggunakan alur Supabase Auth yang aman dengan fallback legacy untuk data lama.

Langkah migrasi produksi:
1. Buat tabel `public.users` dengan kolom `id`, `email`, `username`, `nomor_wa`, `role`, `nama`, `aktif`.
2. Pastikan `id` sama dengan `auth.users.id`.
3. Jalankan file SQL di `supabase/rls-secure.sql` di Supabase SQL Editor.
4. Pastikan setiap user memiliki `email` unik dan aktif.
5. Jangan lagi menyimpan password di tabel `users` dalam bentuk plain text.

## Deploy ke Vercel

1. Push project ke GitHub.
2. Import repository ke Vercel.
3. Set environment variables sesuai `.env.example`.
4. Gunakan build command: `npm run build`.
5. Output directory: `dist`.
6. Pastikan file `vercel.json` sudah ada agar routing SPA berfungsi.

## Run locally

```bash
npm install
npm run dev
```
