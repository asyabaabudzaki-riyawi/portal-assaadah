-- Supabase secure auth + RLS setup for admin / ustadz / wali roles
-- 1) Pastikan tabel public.users memiliki kolom berikut:
--    id bigint primary key,
--    auth_id uuid unique references auth.users(id) on delete cascade,
--    nomor_wa text,
--    role text not null check (role in ('admin','ustadz','wali')),
--    nama text,
--    created_at timestamptz not null default now()

create extension if not exists pgcrypto;

create or replace function public.has_role(expected_role text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.users u
    where u.auth_id = auth.uid()
      and u.role = expected_role
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (auth_id, nomor_wa, nama, role)
  values (
    new.id,
    new.raw_user_meta_data ->> 'nomor_wa',
    coalesce(new.raw_user_meta_data ->> 'nama', 'User'),
    coalesce(new.raw_user_meta_data ->> 'role', 'wali')
  )
  on conflict (auth_id) do update
    set nomor_wa = excluded.nomor_wa,
        nama = excluded.nama,
        role = excluded.role;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.users enable row level security;

create policy "users_select_own_or_admin"
on public.users
for select
using (
  auth.uid() = auth_id
  or public.has_role('admin')
);

create policy "users_insert_self_or_admin"
on public.users
for insert
with check (
  auth.uid() = auth_id
  or public.has_role('admin')
);

create policy "users_update_own_or_admin"
on public.users
for update
using (
  auth.uid() = auth_id
  or public.has_role('admin')
)
with check (
  auth.uid() = auth_id
  or public.has_role('admin')
);

create policy "users_delete_admin_only"
on public.users
for delete
using (public.has_role('admin'));

alter table public.santri enable row level security;

create policy "santri_select_admin_ustadz_or_own_wali"
on public.santri
for select
using (
  public.has_role('admin')
  or public.has_role('ustadz')
  or (public.has_role('wali') and wali_id = auth.uid())
);

create policy "santri_insert_admin_only"
on public.santri
for insert
with check (public.has_role('admin'));

create policy "santri_update_admin_or_ustadz"
on public.santri
for update
using (
  public.has_role('admin')
  or public.has_role('ustadz')
)
with check (
  public.has_role('admin')
  or public.has_role('ustadz')
);

create policy "santri_delete_admin_only"
on public.santri
for delete
using (public.has_role('admin'));

alter table public.hafalan enable row level security;

create policy "hafalan_select_admin_ustadz_or_own_wali"
on public.hafalan
for select
using (
  public.has_role('admin')
  or public.has_role('ustadz')
  or (public.has_role('wali') and wali_id = auth.uid())
);

create policy "hafalan_insert_admin_or_ustadz"
on public.hafalan
for insert
with check (
  public.has_role('admin')
  or public.has_role('ustadz')
);

create policy "hafalan_update_admin_or_ustadz"
on public.hafalan
for update
using (
  public.has_role('admin')
  or public.has_role('ustadz')
)
with check (
  public.has_role('admin')
  or public.has_role('ustadz')
);

create policy "hafalan_delete_admin_only"
on public.hafalan
for delete
using (public.has_role('admin'));

-- Optional: untuk app lama yang masih memakai kolom password di users,
-- jangan simpan password dalam plain text. Jika tetap dibutuhkan, buat kolom baru
-- dan gunakan Supabase Auth sebagai satu-satunya sumber otentikasi.
