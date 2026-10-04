-- ============================================================================
-- Pengantaran, prakiraan cuaca, dan saran logistik AI.
--
-- Memenuhi LOG-01 … LOG-09.
--
-- Barter punya DUA baris `deliveries` (satu per arah); jual-beli satu.
-- Transaksi menjadi `received` hanya setelah semua arah selesai.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete cascade,

  direction public.delivery_direction not null,
  method public.delivery_method not null,
  status public.delivery_status not null default 'awaiting_confirmation',

  -- Titik PRESISI. Dibutuhkan untuk prakiraan cuaca rute dan jarak nyata.
  -- Tidak pernah dikirim ke klien — tidak ada kebijakan SELECT yang
  -- mengembalikan kolom ini ke pengguna; aplikasi membaca lewat fungsi.
  origin_point geography (Point, 4326),
  destination_point geography (Point, 4326),
  distance_m integer,

  scheduled_at timestamptz,
  eta_at timestamptz,
  received_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint deliveries_distance_non_negative
    check (distance_m is null or distance_m >= 0),
  constraint deliveries_received_requires_time
    check ((status = 'received') = (received_at is not null)),

  unique (transaction_id, direction)
);

comment on table public.deliveries is
  'Satu baris per arah pengantaran. Kolom *_point berisi titik presisi dan tidak boleh keluar ke klien.';

create index deliveries_transaction_idx on public.deliveries (transaction_id);
-- Dipakai cron pelepasan otomatis 72 jam.
create index deliveries_arrived_idx
  on public.deliveries (updated_at)
  where status = 'arrived';

create trigger deliveries_set_updated_at
  before update on public.deliveries
  for each row execute function public.set_updated_at();

-- --- delivery_events (hanya-tambah) -----------------------------------------

create table public.delivery_events (
  id bigserial primary key,
  delivery_id uuid not null references public.deliveries (id) on delete cascade,
  status public.delivery_status not null,
  actor_id uuid references public.profiles (id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create index delivery_events_delivery_idx
  on public.delivery_events (delivery_id, created_at);

create trigger delivery_events_append_only
  before update or delete on public.delivery_events
  for each row execute function public.forbid_update_delete();

-- --- weather_snapshots -------------------------------------------------------

create table public.weather_snapshots (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid references public.deliveries (id) on delete cascade,

  -- Kunci sel grid, sehingga beberapa pengantaran di area yang sama berbagi
  -- satu pengambilan data (LOG-07). Dihasilkan `gridCellKey` di lib/geo.ts.
  grid_cell text not null,
  provider text not null,
  forecast jsonb not null,

  valid_from timestamptz not null,
  valid_to timestamptz not null,
  fetched_at timestamptz not null default now(),

  constraint weather_snapshots_window_sane check (valid_to > valid_from)
);

comment on table public.weather_snapshots is
  'Cache prakiraan cuaca per sel grid, TTL 60 menit (LOG-07).';

create index weather_snapshots_cache_idx
  on public.weather_snapshots (grid_cell, fetched_at desc);
create index weather_snapshots_delivery_idx
  on public.weather_snapshots (delivery_id);

-- --- logistics_advices -------------------------------------------------------

create table public.logistics_advices (
  id uuid primary key default gen_random_uuid(),
  delivery_id uuid not null references public.deliveries (id) on delete cascade,

  severity text not null default 'none',
  summary text not null,
  -- Maksimum 3 butir (LOG-05); dipaksakan constraint di bawah.
  tips jsonb not null default '[]'::jsonb,

  -- NULL berarti saran dibuat TANPA data cuaca terkini (LOG-06). UI wajib
  -- menandainya; kolom ini yang membuat perbedaan itu dapat diketahui.
  weather_snapshot_id uuid references public.weather_snapshots (id) on delete set null,

  model text,
  -- Agar pop-up hanya muncul sekali.
  shown_at timestamptz,

  created_at timestamptz not null default now(),

  constraint logistics_advices_severity_valid
    check (severity in ('none', 'caution', 'high')),
  constraint logistics_advices_tips_is_array
    check (jsonb_typeof(tips) = 'array'),
  constraint logistics_advices_tips_max_three
    check (jsonb_array_length(tips) <= 3),
  -- Tanpa data cuaca, tidak boleh ada klaim tingkat bahaya.
  constraint logistics_advices_no_weather_means_none
    check (weather_snapshot_id is not null or severity = 'none')
);

comment on column public.logistics_advices.weather_snapshot_id is
  'NULL = saran umum tanpa data cuaca terkini (LOG-06). UI wajib menampilkan penandanya.';

create index logistics_advices_delivery_idx
  on public.logistics_advices (delivery_id, created_at desc);

-- --- RLS ---------------------------------------------------------------------

alter table public.deliveries enable row level security;

create policy "deliveries_select_party"
  on public.deliveries for select
  to authenticated
  using (public.is_transaction_party(transaction_id));

-- Perubahan tahap hanya lewat advance_delivery() / confirm_receipt(), yang
-- memeriksa peran pelaku dan urutan tahap. Tidak ada kebijakan UPDATE
-- langsung — supaya tidak ada jalan memundurkan atau melompati tahap.

alter table public.delivery_events enable row level security;

create policy "delivery_events_select_party"
  on public.delivery_events for select
  to authenticated
  using (
    exists (
      select 1 from public.deliveries d
       where d.id = delivery_id and public.is_transaction_party(d.transaction_id)
    )
  );

alter table public.weather_snapshots enable row level security;

create policy "weather_snapshots_select_party"
  on public.weather_snapshots for select
  to authenticated
  using (
    delivery_id is null
    or exists (
      select 1 from public.deliveries d
       where d.id = delivery_id and public.is_transaction_party(d.transaction_id)
    )
  );

alter table public.logistics_advices enable row level security;

create policy "logistics_advices_select_party"
  on public.logistics_advices for select
  to authenticated
  using (
    exists (
      select 1 from public.deliveries d
       where d.id = delivery_id and public.is_transaction_party(d.transaction_id)
    )
  );

-- Menandai pop-up sudah dilihat adalah satu-satunya pembaruan yang boleh
-- dilakukan pengguna.
create policy "logistics_advices_update_shown"
  on public.logistics_advices for update
  to authenticated
  using (
    exists (
      select 1 from public.deliveries d
       where d.id = delivery_id and public.is_transaction_party(d.transaction_id)
    )
  )
  with check (
    exists (
      select 1 from public.deliveries d
       where d.id = delivery_id and public.is_transaction_party(d.transaction_id)
    )
  );
