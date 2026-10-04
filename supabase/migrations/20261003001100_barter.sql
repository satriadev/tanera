-- ============================================================================
-- Penawaran barter dan isinya.
--
-- Memenuhi MKT-09, MKT-11, MKT-12, dan menegakkan BR-04 (kuantitas ≤ stok)
-- serta BR-05 (putusan arbiter adalah rekomendasi, bukan penghalang).
--
-- Kolom `*_snapshot` pada barter_offer_items BUKAN duplikasi yang bisa
-- dinormalisasi: inventaris bisa diubah atau dihapus setelah penawaran
-- dikirim, dan riwayat barter harus tetap terbaca utuh bertahun kemudian.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.barter_offers (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null unique references public.transactions (id) on delete cascade,

  -- Kuantitas listing target yang diminta penawar.
  requested_quantity numeric(10, 2) not null,

  -- Hasil perhitungan KODE, bukan AI (SPEC.md §9.5).
  offered_value_total bigint not null,
  requested_value_total bigint not null,
  gap_amount bigint not null,
  gap_percent numeric(5, 2) not null,
  verdict public.barter_verdict not null,

  -- Rekomendasi penyeimbang dari AI: { kind, detail }.
  recommendation_kind public.barter_recommendation_kind not null default 'none',
  recommendation jsonb,

  balance_payment_amount bigint not null default 0,
  balance_payer_id uuid references public.profiles (id) on delete set null,

  -- BR-05: bukti bahwa peringatan "tidak seimbang" sudah ditampilkan dan
  -- diterima penawar. Tanpa kolom ini, tidak ada cara membuktikannya saat
  -- sengketa.
  warning_acknowledged boolean not null default false,

  -- Untuk audit keluaran model.
  arbiter_model text,
  arbiter_raw jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint barter_offers_requested_positive check (requested_quantity > 0),
  constraint barter_offers_values_non_negative
    check (offered_value_total >= 0 and requested_value_total >= 0),
  constraint barter_offers_balance_non_negative check (balance_payment_amount >= 0),
  -- Uang penyeimbang tanpa pembayar tidak bermakna.
  constraint barter_offers_balance_requires_payer
    check (balance_payment_amount = 0 or balance_payer_id is not null),
  -- Putusan `unbalanced` hanya boleh lolos bila peringatannya sudah diterima.
  constraint barter_offers_unbalanced_requires_ack
    check (verdict <> 'unbalanced' or warning_acknowledged)
);

comment on table public.barter_offers is
  'Satu penawaran barter per transaksi. Nilai dan putusan dihitung kode; AI hanya mengisi recommendation dan penjelasannya.';
comment on column public.barter_offers.gap_percent is
  'Selisih relatif terhadap sisi bernilai lebih besar: |A-B| / max(A,B) * 100.';

create index barter_offers_payer_idx on public.barter_offers (balance_payer_id);

create trigger barter_offers_set_updated_at
  before update on public.barter_offers
  for each row execute function public.set_updated_at();

-- --- Isi penawaran -----------------------------------------------------------

create table public.barter_offer_items (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.barter_offers (id) on delete cascade,
  inventory_item_id uuid references public.inventory_items (id) on delete set null,

  -- Dibekukan saat penawaran dibuat; tidak ikut berubah bila inventaris
  -- diedit atau dihapus.
  item_name_snapshot text not null,
  unit_snapshot public.listing_unit not null,
  quantity numeric(10, 2) not null,
  reference_value_per_unit_snapshot bigint not null,

  created_at timestamptz not null default now(),

  constraint barter_offer_items_quantity_positive check (quantity > 0),
  constraint barter_offer_items_value_positive
    check (reference_value_per_unit_snapshot > 0)
);

create index barter_offer_items_offer_idx on public.barter_offer_items (offer_id);

-- BR-04: kuantitas yang ditawarkan tidak boleh melebihi stok inventaris.
--
-- SECURITY DEFINER karena RLS inventory_items hanya mengizinkan pemilik, dan
-- pemeriksaan ini berjalan dalam konteks penawar — yang memang pemiliknya,
-- tetapi definer membuat pemeriksaan tidak bergantung pada itu.
create or replace function public.barter_offer_items_check_stock()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_available numeric(10, 2);
  v_name text;
begin
  if new.inventory_item_id is null then
    return new;
  end if;

  select i.quantity, i.name
    into v_available, v_name
    from public.inventory_items i
   where i.id = new.inventory_item_id;

  if v_available is null then
    raise exception 'Barang inventaris tidak ditemukan.' using errcode = 'foreign_key_violation';
  end if;

  if new.quantity > v_available then
    raise exception
      'Kuantitas yang ditawarkan (%) melebihi stok inventaris "%" (%).',
      new.quantity, v_name, v_available
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger barter_offer_items_check_stock
  before insert or update on public.barter_offer_items
  for each row execute function public.barter_offer_items_check_stock();

-- --- RLS ---------------------------------------------------------------------

alter table public.barter_offers enable row level security;

create policy "barter_offers_select_party"
  on public.barter_offers for select
  to authenticated
  using (public.is_transaction_party(transaction_id));

-- Penawaran dibuat pembeli (penawar).
create policy "barter_offers_insert_buyer"
  on public.barter_offers for insert
  to authenticated
  with check (
    exists (
      select 1 from public.transactions t
       where t.id = transaction_id and t.buyer_id = auth.uid()
    )
  );

create policy "barter_offers_update_party"
  on public.barter_offers for update
  to authenticated
  using (public.is_transaction_party(transaction_id))
  with check (public.is_transaction_party(transaction_id));

alter table public.barter_offer_items enable row level security;

create policy "barter_offer_items_select_party"
  on public.barter_offer_items for select
  to authenticated
  using (
    exists (
      select 1 from public.barter_offers o
       where o.id = offer_id
         and public.is_transaction_party(o.transaction_id)
    )
  );

create policy "barter_offer_items_write_buyer"
  on public.barter_offer_items for all
  to authenticated
  using (
    exists (
      select 1
        from public.barter_offers o
        join public.transactions t on t.id = o.transaction_id
       where o.id = offer_id and t.buyer_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
        from public.barter_offers o
        join public.transactions t on t.id = o.transaction_id
       where o.id = offer_id and t.buyer_id = auth.uid()
    )
  );
