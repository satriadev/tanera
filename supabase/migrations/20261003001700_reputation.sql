-- ============================================================================
-- Ulasan, peristiwa Trust Score, dan perhitungannya.
--
-- Memenuhi AUTH-06 … AUTH-09, BR-11, dan menegakkan BR-07.
--
-- Trust Score TIDAK PERNAH dihitung di aplikasi: peristiwa dicatat di sini,
-- lalu recompute_trust_score() menurunkan skornya. Lihat SPEC.md §9.6.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

-- --- reviews -----------------------------------------------------------------

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions (id) on delete cascade,

  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  reviewee_id uuid not null references public.profiles (id) on delete cascade,

  -- Dua skor terpisah: masuk ke komponen Trust Score yang berbeda.
  honesty_rating smallint not null,
  quality_rating smallint not null,
  body text,

  -- Umpan balik untuk fitur AI, bukan bagian Trust Score.
  ai_advice_helpful boolean,

  created_at timestamptz not null default now(),

  constraint reviews_ratings_range
    check (honesty_rating between 1 and 5 and quality_rating between 1 and 5),
  constraint reviews_no_self check (reviewer_id <> reviewee_id),
  constraint reviews_body_length check (body is null or char_length(body) <= 1000),

  -- BR-11: satu ulasan per transaksi dari pembeli.
  unique (transaction_id)
);

comment on column public.reviews.honesty_rating is
  'Kejujuran transaksi (1-5). Masuk ke komponen honesty Trust Score.';
comment on column public.reviews.quality_rating is
  'Kualitas barang (1-5). Masuk ke komponen quality Trust Score.';

create index reviews_reviewee_idx on public.reviews (reviewee_id, created_at desc);
create index reviews_transaction_idx on public.reviews (transaction_id);

-- BR-11: hanya untuk transaksi `completed`, dalam 30 hari.
create or replace function public.reviews_check_eligibility()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tx public.transactions;
begin
  select * into v_tx from public.transactions where id = new.transaction_id;

  if not found then
    raise exception 'Transaksi tidak ditemukan.' using errcode = 'foreign_key_violation';
  end if;

  if v_tx.status <> 'completed' then
    raise exception 'Ulasan hanya dapat diberikan setelah transaksi selesai.'
      using errcode = 'check_violation';
  end if;

  if new.reviewer_id <> v_tx.buyer_id then
    raise exception 'Hanya pembeli yang dapat memberikan ulasan.'
      using errcode = 'check_violation';
  end if;

  if new.reviewee_id <> v_tx.supplier_id then
    raise exception 'Ulasan hanya dapat ditujukan kepada penjual.'
      using errcode = 'check_violation';
  end if;

  if v_tx.completed_at < now() - interval '30 days' then
    raise exception 'Masa pemberian ulasan untuk transaksi ini sudah lewat.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger reviews_check_eligibility
  before insert on public.reviews
  for each row execute function public.reviews_check_eligibility();

-- --- trust_score_events (hanya-tambah) --------------------------------------

create table public.trust_score_events (
  id bigserial primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,

  source public.trust_event_source not null,
  component public.trust_component not null,
  delta numeric(6, 2) not null,

  reason text not null,
  ref_type text,
  ref_id uuid,

  created_at timestamptz not null default now(),

  constraint trust_score_events_reason_not_blank
    check (char_length(trim(reason)) > 0)
);

comment on table public.trust_score_events is
  'Jejak audit setiap perubahan skor (AUTH-07). Hanya-tambah; hanya pemilik yang boleh membacanya.';

create index trust_score_events_user_idx
  on public.trust_score_events (user_id, created_at desc);
create index trust_score_events_ref_idx
  on public.trust_score_events (ref_type, ref_id);

create trigger trust_score_events_append_only
  before update or delete on public.trust_score_events
  for each row execute function public.forbid_update_delete();

-- --- Perhitungan Trust Score -------------------------------------------------

-- Bobot: kejujuran 50%, kualitas 30%, edukasi 20% (AUTH-06).
--
-- SECURITY DEFINER karena fungsi ini harus menulis kolom skor di `profiles`,
-- yang dijaga trigger prevent_trust_score_tampering. Ia menyatakan dirinya
-- lewat setting sesi `app.allow_trust_score_write`.
create or replace function public.recompute_trust_score(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_honesty numeric := 100;
  v_quality numeric;
  v_education numeric;
  v_trust smallint;
  v_completed integer;
  v_completed_barters integer;
  v_accepted integer;
  v_upvotes integer;
  v_badge record;
begin
  -- honesty: 100 dikurangi/ditambah seluruh peristiwa komponen honesty.
  select 100 + coalesce(sum(delta), 0)
    into v_honesty
    from public.trust_score_events
   where user_id = p_user_id and component = 'honesty';

  -- quality: rata-rata quality_rating diskalakan ke 0-100; 60 bila belum
  -- ada ulasan (pengguna baru tidak dihukum karena belum punya rekam jejak).
  select coalesce(avg(quality_rating) * 20, 60)
    into v_quality
    from public.reviews
   where reviewee_id = p_user_id;

  -- education: 4 poin per jawaban terpilih + 1 poin per upvote diterima.
  -- Komentar AI tidak pernah ikut dihitung (BR-07) — `is_ai = false` di bawah.
  select count(*)
    into v_accepted
    from public.forum_posts p
    join public.forum_comments c on c.id = p.accepted_comment_id
   where c.author_id = p_user_id and not c.is_ai;

  select coalesce(sum(c.upvote_count), 0)
    into v_upvotes
    from public.forum_comments c
   where c.author_id = p_user_id and not c.is_ai;

  v_education := least(100, 4 * v_accepted + v_upvotes);

  v_honesty := greatest(0, least(100, v_honesty));
  v_quality := greatest(0, least(100, v_quality));

  v_trust := round(0.50 * v_honesty + 0.30 * v_quality + 0.20 * v_education);

  -- Rekam jejak transaksi, dipakai juga untuk ambang lencana.
  select
    count(*) filter (where status = 'completed'),
    count(*) filter (where status = 'completed' and type = 'barter')
    into v_completed, v_completed_barters
    from public.transactions
   where supplier_id = p_user_id or buyer_id = p_user_id;

  perform set_config('app.allow_trust_score_write', 'on', true);

  update public.profiles
     set trust_score = v_trust,
         honesty_score = round(v_honesty),
         quality_score = round(v_quality),
         education_score = round(v_education),
         completed_transactions = v_completed,
         completed_barters = v_completed_barters
   where id = p_user_id;

  perform set_config('app.allow_trust_score_write', 'off', true);

  -- --- Evaluasi lencana -----------------------------------------------------
  -- Ambang dibaca dari `badges.criteria` (data, bukan kode) agar dapat
  -- disetel tanpa deploy.
  for v_badge in select code, criteria from public.badges loop
    if public.badge_criteria_met(
         v_badge.criteria, v_trust, v_completed, v_completed_barters, v_accepted
       )
    then
      insert into public.user_badges (user_id, badge_code)
      values (p_user_id, v_badge.code)
      on conflict do nothing;
    else
      delete from public.user_badges
       where user_id = p_user_id and badge_code = v_badge.code;
    end if;
  end loop;
end;
$$;

comment on function public.recompute_trust_score is
  'Satu-satunya tempat kolom skor profiles ditulis. Juga mengevaluasi lencana.';

create or replace function public.badge_criteria_met(
  p_criteria jsonb,
  p_trust smallint,
  p_completed integer,
  p_completed_barters integer,
  p_accepted_answers integer
)
returns boolean
language sql
immutable
as $$
  select
    coalesce(p_trust >= (p_criteria ->> 'min_trust_score')::int, true)
    and coalesce(p_completed >= (p_criteria ->> 'min_completed_transactions')::int, true)
    and coalesce(p_completed <= (p_criteria ->> 'max_completed_transactions')::int, true)
    and coalesce(p_completed_barters >= (p_criteria ->> 'min_completed_barters')::int, true)
    and coalesce(p_accepted_answers >= (p_criteria ->> 'min_accepted_answers')::int, true);
$$;

comment on function public.badge_criteria_met is
  'Mengevaluasi badges.criteria. Kunci yang tidak ada dianggap tidak membatasi.';

-- Ulasan baru selalu memicu hitung ulang skor penerimanya.
create or replace function public.reviews_trigger_recompute()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.trust_score_events (
    user_id, source, component, delta, reason, ref_type, ref_id
  )
  values (
    new.reviewee_id,
    'review_received',
    'quality',
    0,
    format('Ulasan diterima: kejujuran %s, kualitas %s', new.honesty_rating, new.quality_rating),
    'review',
    new.id
  );

  perform public.recompute_trust_score(new.reviewee_id);
  return new;
end;
$$;

comment on function public.reviews_trigger_recompute is
  'delta 0 karena komponen quality dihitung dari rata-rata ulasan, bukan dari akumulasi delta. Barisnya tetap ditulis agar AUTH-07 (dapat diaudit) terpenuhi.';

create trigger reviews_trigger_recompute
  after insert on public.reviews
  for each row execute function public.reviews_trigger_recompute();

-- --- RLS ---------------------------------------------------------------------

alter table public.reviews enable row level security;

-- Ulasan adalah informasi publik: itu dasar kepercayaan di katalog.
create policy "reviews_select_all"
  on public.reviews for select
  using (true);

-- BR-11: hanya PEMBELI yang mengulas, dan hanya tentang penjual. Syarat
-- lengkapnya (status `completed`, jendela 30 hari) diperiksa trigger
-- reviews_check_eligibility; di sini cukup dipastikan pengulas adalah pembeli
-- transaksi itu, supaya niatnya terbaca langsung dari kebijakannya.
create policy "reviews_insert_buyer"
  on public.reviews for insert
  to authenticated
  with check (
    reviewer_id = auth.uid()
    and exists (
      select 1 from public.transactions t
       where t.id = transaction_id
         and t.buyer_id = auth.uid()
         and t.supplier_id = reviewee_id
    )
  );

-- Tidak ada kebijakan UPDATE/DELETE: ulasan yang bisa diubah setelah dibaca
-- orang lain tidak bernilai sebagai dasar kepercayaan.

alter table public.trust_score_events enable row level security;

-- AUTH-07: hanya pemilik yang melihat rincian peristiwa skornya.
create policy "trust_score_events_select_own"
  on public.trust_score_events for select
  to authenticated
  using (user_id = auth.uid());

-- Tidak ada kebijakan INSERT: peristiwa hanya ditulis fungsi domain.
