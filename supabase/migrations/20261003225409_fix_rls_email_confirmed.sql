-- Fix RLS: terima email_confirmed_at sebagai penanda email terverifikasi
-- agar sesuai dengan guard aplikasi (requireVerifiedUser) dan SSR Supabase.

set search_path = public, extensions;

-- listings: insert butuh email terverifikasi
drop policy if exists "listings_insert_own_verified" on public.listings;

create policy "listings_insert_own_verified"
  on public.listings for insert
  to authenticated
  with check (
    supplier_id = auth.uid()
    and (
      (auth.jwt() ->> 'email_verified')::boolean is true
      or auth.jwt() ->> 'email_confirmed_at' is not null
    )
  );

-- transactions: insert butuh email terverifikasi
drop policy if exists "transactions_insert_verified" on public.transactions;

create policy "transactions_insert_verified"
  on public.transactions for insert
  to authenticated
  with check (
    buyer_id = auth.uid()
    and supplier_id <> auth.uid()
    and (
      (auth.jwt() ->> 'email_verified')::boolean is true
      or auth.jwt() ->> 'email_confirmed_at' is not null
    )
  );
