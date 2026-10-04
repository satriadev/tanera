-- ============================================================================
-- Sinkron listing barter → inventaris, dalam satu fungsi atomik (MKT-10).
--
-- Listing `barter`/`both` punya tepat satu item inventaris tertaut
-- (`inventory_items.linked_listing_id`, unik). Item itulah yang dapat
-- ditawarkan pemiliknya di barter lain. Sebelumnya sinkron ini rangkaian
-- select + insert/update dari aplikasi tanpa memeriksa error — termasuk
-- insert dengan `reference_value_per_unit = 0` yang selalu ditolak
-- constraint, sehingga barang diam-diam tidak masuk inventaris.
-- ============================================================================

-- SECURITY INVOKER: RLS `listings_select_active_or_own` dan
-- `inventory_all_own` sudah membatasi ke milik pemanggil; fungsi ini juga
-- memeriksa kepemilikan secara eksplisit.
create or replace function public.sync_listing_inventory(p_listing_id uuid)
returns void
language plpgsql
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

comment on function public.sync_listing_inventory is
  'Menyamakan item inventaris tertaut dengan listing barter miliknya. Dipanggil setelah listing dibuat atau diubah.';

grant execute on function public.sync_listing_inventory(uuid) to authenticated;
