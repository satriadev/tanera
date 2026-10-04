-- ============================================================================
-- Pemeriksaan email terverifikasi di RLS (AUTH-02).
--
-- Kebijakan `listings_insert_own_verified` dan `transactions_insert_buyer`
-- memeriksa `auth.jwt() ->> 'email_verified'`. Token akses Supabase TIDAK
-- memuat klaim itu di tingkat atas (lihat dokumentasi "JWT fields"), sehingga
-- ekspresinya selalu NULL dan setiap insert listing maupun transaksi ditolak.
--
-- Migrasi `20261003225409_fix_rls_email_confirmed` (dijalankan langsung di
-- project) mencoba memperbaikinya dengan `auth.jwt() ->> 'email_confirmed_at'`
-- — klaim itu juga tidak ada di JWT, jadi kedua kebijakan tetap selalu
-- menolak. Migrasi itu juga MENAMBAH kebijakan `transactions_insert_verified`
-- di samping `transactions_insert_buyer` yang lama. Keduanya dirapikan di sini
-- menjadi satu kebijakan per tabel.
--
-- Pengganti: `is_email_verified()` membaca `auth.users.email_confirmed_at`
-- milik pemanggil. Pengguna Google OAuth otomatis terkonfirmasi.
-- ============================================================================

-- SECURITY DEFINER karena peran `authenticated` tidak dapat membaca skema
-- `auth`. Hanya mengembalikan boolean untuk pemanggil sendiri.
create or replace function public.is_email_verified()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select u.email_confirmed_at is not null from auth.users u where u.id = auth.uid()),
    false
  );
$$;

comment on function public.is_email_verified is
  'True bila email pemanggil sudah dikonfirmasi. Dipakai kebijakan RLS yang mensyaratkan AUTH-02.';

revoke all on function public.is_email_verified() from public, anon;
grant execute on function public.is_email_verified() to authenticated;

-- --- Kebijakan yang diperbaiki -----------------------------------------------

drop policy if exists "listings_insert_own_verified" on public.listings;

create policy "listings_insert_own_verified"
  on public.listings for insert
  to authenticated
  with check (
    supplier_id = auth.uid()
    and public.is_email_verified()
  );

drop policy if exists "transactions_insert_buyer" on public.transactions;
drop policy if exists "transactions_insert_verified" on public.transactions;

-- Hanya pembeli yang memulai transaksi, dan hanya dengan email terverifikasi.
create policy "transactions_insert_buyer"
  on public.transactions for insert
  to authenticated
  with check (
    buyer_id = auth.uid()
    and supplier_id <> auth.uid()
    and public.is_email_verified()
  );
