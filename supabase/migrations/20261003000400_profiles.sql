-- ============================================================================
-- Profil, lokasi privat, dan lencana.
--
-- Memenuhi AUTH-04 … AUTH-09 (SPEC.md §2.1).
--
-- Dua representasi lokasi dipisah secara fisik:
--   profiles.approx_point              → sudah di-snap grid, dibaca publik
--   user_private_locations.*_encrypted → terenkripsi, hanya pemilik
-- Lihat SPEC.md §9.9.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

-- --- profiles ----------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,

  -- `text`, bukan `citext`: constraint di bawah sudah memaksa huruf kecil,
  -- jadi perbandingan case-insensitive tidak dibutuhkan — dan kita terhindar
  -- dari satu ketergantungan ekstensi pada tipe kolom.
  username text unique,
  full_name text,
  avatar_url text,
  bio text,
  phone text,

  role public.app_role not null default 'member',

  -- Titik yang sudah di-snap grid ±300 m. INI yang dibaca publik.
  approx_point geography (Point, 4326),
  area_label text,

  search_radius_m integer not null default 5000,
  interested_categories uuid[] not null default '{}',

  -- Skor hanya boleh ditulis oleh recompute_trust_score(); dijaga trigger.
  trust_score smallint not null default 60,
  honesty_score smallint not null default 100,
  quality_score smallint not null default 60,
  education_score smallint not null default 0,

  completed_transactions integer not null default 0,
  completed_barters integer not null default 0,

  -- NULL berarti onboarding belum selesai (AUTH-04).
  onboarded_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9_]{3,20}$'),
  constraint profiles_bio_length
    check (bio is null or char_length(bio) <= 280),
  -- BR-12: di atas 25 km premis hiperlokal gugur.
  constraint profiles_radius_range
    check (search_radius_m between 1000 and 25000),
  constraint profiles_scores_range
    check (
      trust_score between 0 and 100
      and honesty_score between 0 and 100
      and quality_score between 0 and 100
      and education_score between 0 and 100
    ),
  -- Onboarding tidak bisa dinyatakan selesai tanpa isian wajibnya.
  constraint profiles_onboarded_requires_data
    check (
      onboarded_at is null
      or (username is not null and full_name is not null and approx_point is not null)
    )
);

comment on table public.profiles is
  'Satu baris per pengguna. id sama dengan auth.users.id.';
comment on column public.profiles.approx_point is
  'Titik ter-snap grid ±300 m — aman dibaca publik. Titik presisi ada di user_private_locations.';
comment on column public.profiles.phone is
  'Hanya ditampilkan ke mitra transaksi setelah kesepakatan locked; dipaksakan di lapisan kueri.';
comment on column public.profiles.trust_score is
  'Turunan dari trust_score_events + reviews. Jangan pernah ditulis dari aplikasi.';

create index profiles_approx_point_gist on public.profiles using gist (approx_point);
create index profiles_role_idx on public.profiles (role) where role <> 'member';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- --- Penjaga kolom skor ------------------------------------------------------

-- AUTH-06: skor adalah turunan, bukan data yang boleh disunting. Trigger ini
-- menolak perubahannya kecuali pemanggil menyatakan diri sebagai fungsi
-- resmi lewat setting sesi — yang hanya di-set di dalam
-- recompute_trust_score().
create or replace function public.prevent_trust_score_tampering()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.allow_trust_score_write', true) = 'on' then
    return new;
  end if;

  if new.trust_score is distinct from old.trust_score
     or new.honesty_score is distinct from old.honesty_score
     or new.quality_score is distinct from old.quality_score
     or new.education_score is distinct from old.education_score
  then
    raise exception
      'Kolom skor hanya boleh diubah oleh recompute_trust_score(). Lihat DATABASE.md.'
      using errcode = 'restrict_violation';
  end if;

  -- Peran bukan sesuatu yang boleh diubah pengguna atas dirinya sendiri, dan
  -- tidak ada antarmuka untuk mengubahnya. Promosi moderator dilakukan lewat
  -- SQL dengan gerbang ini dibuka sengaja — lihat DATABASE.md §1.5.
  if new.role is distinct from old.role
     and current_setting('app.allow_role_write', true) <> 'on'
  then
    raise exception
      'Peran tidak dapat diubah dari aplikasi. Lihat DATABASE.md §1.5.'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

create trigger profiles_prevent_score_tampering
  before update on public.profiles
  for each row execute function public.prevent_trust_score_tampering();

-- --- Snap otomatis pada approx_point ----------------------------------------

-- Lapisan aplikasi TIDAK perlu ingat memanggil snap: database yang
-- memastikannya. Titik presisi tidak boleh pernah tersimpan di kolom ini.
create or replace function public.profiles_snap_approx_point()
returns trigger
language plpgsql
set search_path = public, extensions, pg_temp
as $$
begin
  if new.approx_point is not null then
    new.approx_point := public.snap_point_to_grid(new.approx_point, 300);
  end if;
  return new;
end;
$$;

create trigger profiles_snap_approx_point
  before insert or update of approx_point on public.profiles
  for each row execute function public.profiles_snap_approx_point();

-- --- Pembantu RLS yang bergantung pada profiles -----------------------------

create or replace function public.current_app_role()
returns public.app_role
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select p.role from public.profiles p where p.id = auth.uid()),
    'member'::public.app_role
  );
$$;

create or replace function public.has_app_role(p_roles public.app_role[])
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select public.current_app_role() = any (p_roles);
$$;

comment on function public.current_app_role is
  'Peran pengguna saat ini. SECURITY DEFINER agar tidak memicu RLS profiles secara rekursif.';

-- --- RLS: profiles -----------------------------------------------------------

alter table public.profiles enable row level security;

-- Profil publik: siapa pun boleh membaca. Kolom sensitif (phone) dibatasi di
-- lapisan kueri aplikasi, bukan di RLS — RLS Postgres bekerja per baris,
-- bukan per kolom.
create policy "profiles_select_public"
  on public.profiles for select
  using (true);

create policy "profiles_insert_self"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_self"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- --- user_private_locations --------------------------------------------------

create table public.user_private_locations (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  precise_point_encrypted bytea not null,
  address_detail_encrypted bytea,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.user_private_locations is
  'Lokasi presisi, terenkripsi. Dibaca pemilik lewat get_own_location(), atau mitra transaksi lewat get_counterparty_address() setelah kesepakatan locked.';

create trigger user_private_locations_set_updated_at
  before update on public.user_private_locations
  for each row execute function public.set_updated_at();

alter table public.user_private_locations enable row level security;

-- Tidak ada kebijakan SELECT. Pembacaan HANYA lewat fungsi security definer,
-- agar syarat "kesepakatan sudah locked" tidak bisa dilewati.
create policy "private_locations_insert_self"
  on public.user_private_locations for insert
  to authenticated
  with check (auth.uid() = user_id);

create policy "private_locations_update_self"
  on public.user_private_locations for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "private_locations_delete_self"
  on public.user_private_locations for delete
  to authenticated
  using (auth.uid() = user_id);

-- --- Menyimpan & membaca lokasi presisi -------------------------------------

create or replace function public.set_private_location(
  p_lat double precision,
  p_lng double precision,
  p_address_detail text default null
)
returns void
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_key text := public.location_encryption_key();
  v_point geography;
begin
  if v_user is null then
    raise exception 'Butuh sesi pengguna.' using errcode = 'insufficient_privilege';
  end if;

  v_point := st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography;

  insert into public.user_private_locations (
    user_id, precise_point_encrypted, address_detail_encrypted
  )
  values (
    v_user,
    pgp_sym_encrypt(st_asewkt(v_point::geometry), v_key),
    case when p_address_detail is null then null
         else pgp_sym_encrypt(p_address_detail, v_key) end
  )
  on conflict (user_id) do update
    set precise_point_encrypted = excluded.precise_point_encrypted,
        address_detail_encrypted = excluded.address_detail_encrypted;

  -- Titik publik diturunkan dari titik presisi, lewat trigger snap.
  update public.profiles
     set approx_point = v_point
   where id = v_user;
end;
$$;

comment on function public.set_private_location is
  'Menyimpan lokasi presisi terenkripsi dan memperbarui approx_point pemiliknya. Dipanggil dari onboarding dan pengaturan lokasi.';

create or replace function public.get_own_location()
returns table (lat double precision, lng double precision, address_detail text)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_key text;
  v_row public.user_private_locations;
  v_point geometry;
begin
  if v_user is null then
    raise exception 'Butuh sesi pengguna.' using errcode = 'insufficient_privilege';
  end if;

  select * into v_row from public.user_private_locations where user_id = v_user;
  if not found then
    return;
  end if;

  v_key := public.location_encryption_key();
  v_point := st_geomfromewkt(pgp_sym_decrypt(v_row.precise_point_encrypted, v_key));

  return query
    select st_y(v_point),
           st_x(v_point),
           case when v_row.address_detail_encrypted is null then null
                else pgp_sym_decrypt(v_row.address_detail_encrypted, v_key) end;
end;
$$;

-- --- Lencana -----------------------------------------------------------------

create table public.badges (
  code text primary key,
  name text not null,
  description text not null,
  -- Ambang sebagai DATA, bukan kode — agar bisa disetel tanpa deploy.
  criteria jsonb not null default '{}'::jsonb,
  sort_order smallint not null default 0
);

comment on column public.badges.criteria is
  'Ambang pencapaian dalam bentuk data; dievaluasi recompute_trust_score(). Lihat SPEC.md §2.1.1.';

insert into public.badges (code, name, description, criteria, sort_order) values
  (
    'new_resident',
    'Warga Baru',
    'Belum menyelesaikan transaksi pertama.',
    '{"max_completed_transactions": 0}'::jsonb,
    10
  ),
  (
    'trusted_neighbor',
    'Tetangga Terpercaya',
    'Trust Score minimal 75 dengan sedikitnya 5 transaksi selesai.',
    '{"min_trust_score": 75, "min_completed_transactions": 5}'::jsonb,
    20
  ),
  (
    'community_pillar',
    'Pilar Komunitas',
    'Trust Score minimal 88 dengan sedikitnya 20 transaksi selesai.',
    '{"min_trust_score": 88, "min_completed_transactions": 20}'::jsonb,
    30
  ),
  (
    -- Catatan: ambang "minimal 3 upvote per jawaban" di SPEC.md §2.1.1 belum
    -- dievaluasi badge_criteria_met(). Kunci itu sengaja TIDAK dicantumkan di
    -- sini supaya criteria tidak memuat syarat yang sebenarnya diabaikan.
    -- Tambahkan bersama perubahan badge_criteria_met(), bukan sebelumnya.
    'knowledge_keeper',
    'Penjaga Ilmu',
    'Punya 15 jawaban forum yang dipilih sebagai jawaban terbaik.',
    '{"min_accepted_answers": 15}'::jsonb,
    40
  ),
  (
    'fair_barter_partner',
    'Mitra Barter Adil',
    'Menyelesaikan 10 barter.',
    -- Syarat "tanpa sengketa" di SPEC.md §2.1.1 belum dapat dievaluasi:
    -- modul sengketa di luar lingkup saat ini. Tambahkan bersama modulnya.
    '{"min_completed_barters": 10}'::jsonb,
    50
  );

alter table public.badges enable row level security;

create policy "badges_select_all"
  on public.badges for select
  using (true);

create table public.user_badges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge_code text not null references public.badges (code) on delete cascade,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge_code)
);

create index user_badges_user_idx on public.user_badges (user_id);

alter table public.user_badges enable row level security;

create policy "user_badges_select_all"
  on public.user_badges for select
  using (true);

-- Tidak ada kebijakan tulis: lencana hanya diberikan recompute_trust_score().

-- --- Profil otomatis untuk pengguna baru ------------------------------------

-- Dijalankan saat Supabase Auth membuat pengguna. Hanya membuat baris
-- kosong; isian wajibnya dilengkapi di wizard onboarding (AUTH-04).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do nothing;

  insert into public.user_badges (user_id, badge_code)
  values (new.id, 'new_resident')
  on conflict do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
