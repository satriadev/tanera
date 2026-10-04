-- ============================================================================
-- BR-09: `listings.barter_reference_value` tidak boleh terbaca klien.
--
-- Sebelumnya `anon` dan `authenticated` punya SELECT tingkat tabel pada
-- `listings`, sehingga siapa pun — termasuk tamu dengan anon key publik —
-- dapat membaca nilai acuan internal barter lewat REST
-- (`/rest/v1/listings?select=barter_reference_value`). Larangan `select *`
-- di aplikasi tidak melindungi dari permintaan langsung.
--
-- Perubahan:
--   1. SELECT kolom eksplisit untuk anon & authenticated, TANPA
--      barter_reference_value. INSERT/UPDATE pemilik tidak berubah.
--   2. own_listing_barter_values(): pemilik membaca nilainya sendiri untuk
--      formulir ubah listing (SECURITY DEFINER, dibatasi auth.uid()).
--   3. sync_listing_inventory() menjadi SECURITY DEFINER karena perlu nilai
--      itu untuk inventaris; pemeriksaan kepemilikan eksplisitnya tetap.
-- ============================================================================

revoke select on public.listings from anon, authenticated;
grant select (id, supplier_id, title, description, category_id, unit, quantity_available, quantity_reserved, trade_mode, price_per_unit, harvest_date, status, approx_point, area_label, view_count, created_at, updated_at) on public.listings to anon, authenticated;

create or replace function public.own_listing_barter_values(p_listing_ids uuid[])
returns table (id uuid, barter_reference_value bigint)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select l.id, l.barter_reference_value
    from public.listings l
   where l.id = any (p_listing_ids)
     and l.supplier_id = auth.uid();
$$;

comment on function public.own_listing_barter_values(uuid[]) is
  'BR-09: nilai acuan barter listing milik pemanggil saja. Kolomnya tidak dapat dibaca langsung oleh klien.';

revoke all on function public.own_listing_barter_values(uuid[]) from public, anon;
grant execute on function public.own_listing_barter_values(uuid[]) to authenticated;

create or replace function public.sync_listing_inventory(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_listing public.listings;
begin
  select * into v_listing
    from public.listings
   where id = p_listing_id and supplier_id = auth.uid();
  if not found then
    raise exception 'Listing tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  if v_listing.trade_mode in ('barter', 'both') then
    -- Constraint listing menjamin barter_reference_value > 0 untuk mode ini.
    insert into public.inventory_items (
      owner_id, name, category_id, unit, quantity,
      reference_value_per_unit, linked_listing_id
    )
    values (
      v_listing.supplier_id,
      v_listing.title,
      v_listing.category_id,
      v_listing.unit,
      greatest(0, v_listing.quantity_available - v_listing.quantity_reserved),
      v_listing.barter_reference_value,
      v_listing.id
    )
    on conflict (linked_listing_id) where linked_listing_id is not null
    do update set
      name = excluded.name,
      category_id = excluded.category_id,
      unit = excluded.unit,
      quantity = excluded.quantity,
      reference_value_per_unit = excluded.reference_value_per_unit;
  else
    -- Tidak lagi dibarter: lepas tautannya, barang tetap di inventaris.
    update public.inventory_items
       set linked_listing_id = null
     where linked_listing_id = p_listing_id
       and owner_id = auth.uid();
  end if;
end;
$$;
