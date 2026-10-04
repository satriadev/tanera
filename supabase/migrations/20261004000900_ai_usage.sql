-- ============================================================================
-- Pencatatan & pembatasan laju AI di Postgres — SPEC.md §9.10, §10.7.
--
-- Dua masalah yang ditutup:
--
--   1. `ai_usage_logs` tidak pernah terisi. Aplikasi menyisipkan lewat klien
--      sesi pengguna, padahal tabel itu tidak punya kebijakan untuk pengguna
--      (dan nama fitur yang dikirim memakai tanda hubung, sedangkan
--      constraint memakai garis bawah). `record_ai_usage()` kini satu-satunya
--      jalan masuk untuk pengguna; `user_id` diambil dari sesi, bukan dari
--      argumen, sehingga pengguna tidak dapat mencatat atas nama orang lain.
--
--   2. Pembatas laju hanya ada di memori proses — tidak berlaku lintas
--      instance, dan di produksi tanpa Upstash SELURUH AI ditolak.
--      `consume_ai_quota()` menghitung dan memesan kuota secara atomik
--      (advisory lock per pengguna + fitur), gagal tertutup bila dipanggil
--      tanpa pengguna.
--
-- Service role (cron) boleh menyebut `p_user_id` secara eksplisit; peran lain
-- selalu memakai `auth.uid()`.
-- ============================================================================

create table public.ai_rate_limit_events (
  id bigserial primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  feature text not null,
  created_at timestamptz not null default now()
);

comment on table public.ai_rate_limit_events is
  'Pemesanan kuota AI per pengguna (SPEC.md §9.10). Diisi hanya consume_ai_quota(); baris > 2 hari dibuang otomatis.';

create index ai_rate_limit_events_lookup_idx
  on public.ai_rate_limit_events (user_id, feature, created_at desc);

alter table public.ai_rate_limit_events enable row level security;
-- Tanpa kebijakan: hanya fungsi di bawah dan service role.

create or replace function public.ai_feature_known(p_feature text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select p_feature in (
    'plant_doctor', 'barter_arbiter', 'logistics_advice', 'forum_assistant', 'listing_quality'
  );
$$;

create or replace function public.consume_ai_quota(
  p_feature text,
  p_hourly integer,
  p_daily integer,
  p_user_id uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := case
    when auth.role() = 'service_role' then p_user_id
    else auth.uid()
  end;
  v_hour integer;
  v_day integer;
begin
  if v_user is null or not public.ai_feature_known(p_feature) then
    return false;
  end if;

  -- Serialisasi per pengguna + fitur agar dua permintaan bersamaan tidak
  -- sama-sama lolos di kuota terakhir.
  perform pg_advisory_xact_lock(hashtextextended(v_user::text || ':' || p_feature, 0));

  select
    count(*) filter (where created_at > now() - interval '1 hour'),
    count(*)
    into v_hour, v_day
    from public.ai_rate_limit_events
   where user_id = v_user
     and feature = p_feature
     and created_at > now() - interval '1 day';

  if v_hour >= p_hourly or v_day >= p_daily then
    return false;
  end if;

  insert into public.ai_rate_limit_events (user_id, feature) values (v_user, p_feature);

  -- Pembersihan kecil; tidak perlu cron tersendiri.
  delete from public.ai_rate_limit_events
   where user_id = v_user and created_at < now() - interval '2 days';

  return true;
end;
$$;

create or replace function public.record_ai_usage(
  p_feature text,
  p_model text,
  p_input_tokens integer,
  p_output_tokens integer,
  p_latency_ms integer,
  p_estimated_cost_idr bigint,
  p_ok boolean,
  p_error_code text default null,
  p_user_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.ai_feature_known(p_feature) then
    raise exception 'Fitur AI tidak dikenal.' using errcode = 'check_violation';
  end if;

  insert into public.ai_usage_logs (
    user_id, feature, model, input_tokens, output_tokens, latency_ms,
    estimated_cost_idr, ok, error_code
  )
  values (
    case when auth.role() = 'service_role' then p_user_id else auth.uid() end,
    p_feature, p_model, greatest(p_input_tokens, 0), greatest(p_output_tokens, 0),
    p_latency_ms, greatest(p_estimated_cost_idr, 0), p_ok, left(p_error_code, 40)
  );
end;
$$;

revoke all on function
  public.consume_ai_quota(text, integer, integer, uuid),
  public.record_ai_usage(text, text, integer, integer, integer, bigint, boolean, text, uuid)
from public, anon;

grant execute on function
  public.consume_ai_quota(text, integer, integer, uuid),
  public.record_ai_usage(text, text, integer, integer, integer, bigint, boolean, text, uuid)
to authenticated, service_role;

grant all on public.ai_rate_limit_events to service_role;
grant usage, select on sequence public.ai_rate_limit_events_id_seq to service_role;

-- --- Hasil diagnosis tidak dapat diubah pemiliknya ---------------------------
-- Kebijakan `plant_diagnoses_update_own` hanya dimaksudkan untuk tombol
-- `Tandai Membantu`. Tanpa batasan kolom, pemilik dapat mengganti hasil AI
-- (nama kondisi, langkah) lalu melampirkannya ke forum seolah keluaran AI.
create or replace function public.plant_diagnoses_guard_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if (to_jsonb(new) - 'marked_helpful') is distinct from (to_jsonb(old) - 'marked_helpful') then
    raise exception 'Hanya penanda "membantu" yang dapat diubah pada hasil diagnosis.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger plant_diagnoses_guard_columns
  before update on public.plant_diagnoses
  for each row execute function public.plant_diagnoses_guard_columns();
