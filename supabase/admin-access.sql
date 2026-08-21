-- Jalankan sekali di Supabase SQL Editor.
-- Relasi disimpan memakai UUID auth.users agar konsisten dengan RLS.

alter table public.users add column if not exists auth_id uuid unique references auth.users(id) on delete cascade;
alter table public.users add column if not exists kelas_ajar text[] not null default '{}';
alter table public.users add column if not exists aktif boolean not null default true;
alter table public.users alter column nomor_wa drop not null;
-- Password is managed by Supabase Auth. Keep the legacy column only for
-- backwards compatibility and never write plaintext passwords to it.
alter table public.users alter column password drop not null;

alter table public.santri add column if not exists wali_id uuid references auth.users(id) on delete set null;
alter table public.santri add column if not exists ustadz_id uuid references auth.users(id) on delete set null;
alter table public.santri add column if not exists created_by uuid references auth.users(id) on delete set null;

create index if not exists santri_kelas_idx on public.santri(kelas);
create index if not exists santri_wali_id_idx on public.santri(wali_id);
create index if not exists santri_ustadz_id_idx on public.santri(ustadz_id);

alter table public.users enable row level security;
alter table public.santri enable row level security;

drop policy if exists "admin_full_users" on public.users;
create policy "admin_full_users" on public.users
for all using (public.has_role('admin')) with check (public.has_role('admin'));

drop policy if exists "admin_full_santri" on public.santri;
create policy "admin_full_santri" on public.santri
for all using (public.has_role('admin')) with check (public.has_role('admin'));

drop policy if exists "ustadz_read_assigned_santri" on public.santri;
create policy "ustadz_read_assigned_santri" on public.santri
for select using (public.has_role('ustadz') and ustadz_id = auth.uid());

drop policy if exists "wali_read_linked_santri" on public.santri;
create policy "wali_read_linked_santri" on public.santri
for select using (public.has_role('wali') and wali_id = auth.uid());
