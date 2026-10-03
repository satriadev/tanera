-- ============================================================================
-- Laporan konten dan pencatatan pemakaian AI.
--
-- Memenuhi FRM-10, dan mendukung pemantauan biaya di SPEC.md §10.7.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,

  target_type public.report_target not null,
  target_id uuid not null,

  reason text not null,
  status public.report_status not null default 'open',

  handled_by uuid references public.profiles (id) on delete set null,
  handled_at timestamptz,
  note text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint reports_reason_not_blank check (char_length(trim(reason)) > 0),
  constraint reports_handled_complete
    check (
      status = 'open'
      or (handled_by is not null and handled_at is not null)
    ),
  -- Satu pengguna tidak perlu melaporkan hal yang sama berulang kali.
  unique (reporter_id, target_type, target_id)
);

create index reports_open_idx
  on public.reports (created_at)
  where status = 'open';
create index reports_target_idx on public.reports (target_type, target_id);

create trigger reports_set_updated_at
  before update on public.reports
  for each row execute function public.set_updated_at();

alter table public.reports enable row level security;

-- Pelapor melihat laporannya sendiri; moderator melihat semuanya.
create policy "reports_select_own_or_moderator"
  on public.reports for select
  to authenticated
  using (
    reporter_id = auth.uid()
    or public.has_app_role(array['moderator']::public.app_role[])
  );

create policy "reports_insert_own"
  on public.reports for insert
  to authenticated
  with check (reporter_id = auth.uid());

create policy "reports_update_moderator"
  on public.reports for update
  to authenticated
  using (public.has_app_role(array['moderator']::public.app_role[]))
  with check (public.has_app_role(array['moderator']::public.app_role[]));

-- --- ai_usage_logs -----------------------------------------------------------

create table public.ai_usage_logs (
  id bigserial primary key,
  -- NULL berarti dipanggil sistem (cron forum-assistant).
  user_id uuid references public.profiles (id) on delete set null,

  feature text not null,
  model text not null,

  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  latency_ms integer,
  estimated_cost_idr bigint not null default 0,

  ok boolean not null,
  error_code text,

  created_at timestamptz not null default now(),

  constraint ai_usage_logs_tokens_non_negative
    check (input_tokens >= 0 and output_tokens >= 0),
  constraint ai_usage_logs_feature_known
    check (
      feature in (
        'plant_doctor',
        'barter_arbiter',
        'logistics_advice',
        'forum_assistant',
        'listing_quality'
      )
    )
);

comment on table public.ai_usage_logs is
  'Metrik pemakaian AI saja. Prompt lengkap dan gambar TIDAK disimpan di sini (SPEC.md §10.7).';

create index ai_usage_logs_feature_idx
  on public.ai_usage_logs (feature, created_at desc);
create index ai_usage_logs_user_idx
  on public.ai_usage_logs (user_id, created_at desc);

-- Tidak ada indeks atas `date_trunc('month', created_at)`: `date_trunc` pada
-- `timestamptz` hanya STABLE (hasilnya bergantung TimeZone sesi), sehingga
-- Postgres menolaknya di ekspresi indeks. Tidak perlu juga —
-- `ai_usage_current_month()` memfilter RENTANG `created_at >= …`, yang sudah
-- dilayani dua indeks di atas.

alter table public.ai_usage_logs enable row level security;

-- Tidak ada kebijakan apa pun untuk pengguna: tabel ini hanya untuk
-- pemantauan biaya lewat service_role.

-- --- Pemakaian AI bulan berjalan --------------------------------------------

-- Dipakai untuk ambang anggaran di SPEC.md §10.7.
create or replace function public.ai_usage_current_month()
returns table (
  feature text,
  call_count bigint,
  failed_count bigint,
  input_tokens bigint,
  output_tokens bigint,
  estimated_cost_idr bigint
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    l.feature,
    count(*),
    count(*) filter (where not l.ok),
    sum(l.input_tokens),
    sum(l.output_tokens),
    sum(l.estimated_cost_idr)
  from public.ai_usage_logs l
  where l.created_at >= date_trunc('month', now())
  group by l.feature
  order by sum(l.estimated_cost_idr) desc;
$$;

revoke all on function public.ai_usage_current_month() from public, anon, authenticated;

-- --- Feature flag ------------------------------------------------------------

-- SPEC.md §10.7: saat anggaran AI terlampaui, fitur dimatikan lewat flag di
-- tabel — bukan variabel lingkungan — agar dapat diubah tanpa deploy.
create table public.feature_flags (
  key text primary key,
  enabled boolean not null default true,
  note text,
  updated_at timestamptz not null default now()
);

create trigger feature_flags_set_updated_at
  before update on public.feature_flags
  for each row execute function public.set_updated_at();

insert into public.feature_flags (key, enabled, note) values
  ('ai_plant_doctor',    true, 'Inti produk — dimatikan terakhir.'),
  ('ai_barter_arbiter',  true, 'Inti produk — dimatikan terakhir.'),
  ('ai_logistics_advice', true, 'Dimatikan pada 100% anggaran.'),
  ('ai_forum_assistant', true, 'Dimatikan pada 100% anggaran.'),
  ('ai_listing_quality', true, 'Prioritas P2 — dimatikan pertama.');

alter table public.feature_flags enable row level security;

create policy "feature_flags_select_authenticated"
  on public.feature_flags for select
  to authenticated
  using (true);

-- Tidak ada kebijakan tulis: flag diubah dari dasbor operasional
-- (service_role) atau langsung di SQL editor.
