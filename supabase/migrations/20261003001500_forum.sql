-- ============================================================================
-- Forum komunitas: kiriman, komentar, upvote, dan Weekly Hits.
--
-- Memenuhi FRM-01 … FRM-10 dan menegakkan BR-07 (jawaban AI tidak
-- menghasilkan Trust Score dan tidak menandai kiriman terjawab warga).
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.forum_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,

  kind public.forum_post_kind not null,
  title text not null,
  body text not null,
  image_path text,
  category_id uuid references public.categories (id) on delete set null,

  state public.forum_post_state not null default 'open',

  -- Dipelihara trigger. Aplikasi tidak pernah menulis kolom ini.
  upvote_count integer not null default 0,
  comment_count integer not null default 0,

  accepted_comment_id uuid,

  -- Kunci idempotensi: satu kiriman maksimum satu jawaban AI (invarian F1).
  ai_answered_at timestamptz,
  ai_attempts smallint not null default 0,

  -- Untuk panel "Sedang terjadi di sekitarmu" (FRM-09). Ter-snap grid.
  approx_point geography (Point, 4326),

  -- Terisi bila kiriman dibuat dari hasil Plant Doctor (DOC-07).
  diagnosis_id uuid,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint forum_posts_title_length check (char_length(title) between 5 and 140),
  constraint forum_posts_body_length check (char_length(body) between 10 and 5000),
  constraint forum_posts_counts_non_negative
    check (upvote_count >= 0 and comment_count >= 0),
  constraint forum_posts_ai_attempts_capped check (ai_attempts between 0 and 3),
  -- F5: kiriman bertipe `tip` tidak pernah dijawab AI.
  constraint forum_posts_tips_not_ai_answered
    check (kind = 'question' or (ai_answered_at is null and state <> 'answered_by_ai'))
);

comment on column public.forum_posts.ai_answered_at is
  'Kunci idempotensi jawaban AI (invarian F1). Diisi sekali, tidak pernah dikosongkan.';
comment on column public.forum_posts.state is
  'answered_by_ai BUKAN keadaan selesai — komentar warga pertama memindahkannya ke answered_by_community (F2).';

create index forum_posts_created_idx on public.forum_posts (created_at desc);
create index forum_posts_kind_state_idx on public.forum_posts (kind, state);
create index forum_posts_author_idx on public.forum_posts (author_id);
create index forum_posts_category_idx on public.forum_posts (category_id);
create index forum_posts_point_gist on public.forum_posts using gist (approx_point);
-- Dipakai cron forum-assistant.
create index forum_posts_awaiting_ai_idx
  on public.forum_posts (created_at)
  where kind = 'question' and state = 'open' and ai_answered_at is null;

create trigger forum_posts_set_updated_at
  before update on public.forum_posts
  for each row execute function public.set_updated_at();

create or replace function public.forum_posts_copy_approx_point()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.approx_point is null then
    select p.approx_point into new.approx_point
      from public.profiles p where p.id = new.author_id;
  end if;
  return new;
end;
$$;

create trigger forum_posts_copy_approx_point
  before insert on public.forum_posts
  for each row execute function public.forum_posts_copy_approx_point();

-- --- forum_comments ----------------------------------------------------------

create table public.forum_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.forum_posts (id) on delete cascade,

  -- NULL berarti komentar AI (FRM-05).
  author_id uuid references public.profiles (id) on delete cascade,
  parent_id uuid references public.forum_comments (id) on delete cascade,

  body text not null,
  is_ai boolean not null default false,
  ai_model text,

  upvote_count integer not null default 0,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint forum_comments_body_length check (char_length(body) between 2 and 3000),
  constraint forum_comments_upvote_non_negative check (upvote_count >= 0),
  -- Komentar AI selalu tanpa penulis manusia, dan sebaliknya.
  constraint forum_comments_ai_has_no_author
    check (is_ai = (author_id is null)),
  constraint forum_comments_ai_has_model
    check (not is_ai or ai_model is not null)
);

create index forum_comments_post_idx
  on public.forum_comments (post_id, upvote_count desc, created_at);
create index forum_comments_author_idx on public.forum_comments (author_id);
create index forum_comments_parent_idx on public.forum_comments (parent_id);

create trigger forum_comments_set_updated_at
  before update on public.forum_comments
  for each row execute function public.set_updated_at();

alter table public.forum_posts
  add constraint forum_posts_accepted_comment_fk
  foreign key (accepted_comment_id)
  references public.forum_comments (id)
  on delete set null;

-- FRM-02: kedalaman maksimum dua tingkat.
create or replace function public.forum_comments_limit_depth()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_parent_has_parent boolean;
begin
  if new.parent_id is null then
    return new;
  end if;

  select c.parent_id is not null
    into v_parent_has_parent
    from public.forum_comments c
   where c.id = new.parent_id;

  if v_parent_has_parent then
    raise exception 'Balasan hanya dapat sampai dua tingkat.'
      using errcode = 'check_violation';
  end if;

  return new;
end;
$$;

create trigger forum_comments_limit_depth
  before insert on public.forum_comments
  for each row execute function public.forum_comments_limit_depth();

-- --- Jumlah komentar dan status kiriman -------------------------------------

create or replace function public.forum_comments_maintain_post()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_post_id uuid := coalesce(new.post_id, old.post_id);
  v_human_count integer;
  v_total_count integer;
  v_kind public.forum_post_kind;
  v_ai_answered timestamptz;
begin
  select count(*) filter (where not is_ai), count(*)
    into v_human_count, v_total_count
    from public.forum_comments
   where post_id = v_post_id;

  select kind, ai_answered_at into v_kind, v_ai_answered
    from public.forum_posts where id = v_post_id;

  update public.forum_posts
     set comment_count = v_total_count,
         -- F2: komentar warga pertama selalu mengalahkan jawaban AI.
         state = case
           when v_kind = 'tip' then state
           when v_human_count > 0 then 'answered_by_community'::public.forum_post_state
           when v_ai_answered is not null then 'answered_by_ai'::public.forum_post_state
           else 'open'::public.forum_post_state
         end
   where id = v_post_id;

  return coalesce(new, old);
end;
$$;

create trigger forum_comments_maintain_post
  after insert or delete on public.forum_comments
  for each row execute function public.forum_comments_maintain_post();

-- --- forum_votes -------------------------------------------------------------

create table public.forum_votes (
  target_type public.vote_target not null,
  target_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (target_type, target_id, user_id)
);

comment on table public.forum_votes is
  'FRM-03: satu pengguna satu upvote per sasaran. Jumlahnya dipelihara trigger — aplikasi tidak pernah menulis upvote_count.';

create index forum_votes_target_idx on public.forum_votes (target_type, target_id);
-- Dipakai materialized view Weekly Hits.
create index forum_votes_recent_idx on public.forum_votes (created_at desc);

create or replace function public.forum_votes_maintain_counts()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_type public.vote_target := coalesce(new.target_type, old.target_type);
  v_id uuid := coalesce(new.target_id, old.target_id);
  v_count integer;
begin
  select count(*) into v_count
    from public.forum_votes
   where target_type = v_type and target_id = v_id;

  if v_type = 'post' then
    update public.forum_posts set upvote_count = v_count where id = v_id;
  else
    update public.forum_comments set upvote_count = v_count where id = v_id;
  end if;

  return coalesce(new, old);
end;
$$;

create trigger forum_votes_maintain_counts
  after insert or delete on public.forum_votes
  for each row execute function public.forum_votes_maintain_counts();

-- --- Weekly Hits (FRM-07) ----------------------------------------------------

-- Berbasis upvote 7 hari terakhir, BUKAN total sepanjang waktu. Dihitung
-- sebagai materialized view agar feed tidak menjalankan agregasi ini pada
-- setiap permintaan; disegarkan cron tiap 15 menit.
create materialized view public.forum_weekly_hits as
select
  p.id as post_id,
  count(v.user_id) as weekly_upvotes,
  max(v.created_at) as last_voted_at
from public.forum_posts p
join public.forum_votes v
  on v.target_type = 'post'
 and v.target_id = p.id
 and v.created_at > now() - interval '7 days'
group by p.id;

-- Unique index wajib agar REFRESH ... CONCURRENTLY bisa dipakai.
create unique index forum_weekly_hits_post_idx
  on public.forum_weekly_hits (post_id);
create index forum_weekly_hits_rank_idx
  on public.forum_weekly_hits (weekly_upvotes desc);

create or replace function public.refresh_forum_weekly_hits()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  refresh materialized view concurrently public.forum_weekly_hits;
exception
  -- CONCURRENTLY gagal dalam dua keadaan yang keduanya sah:
  --   · view belum pernah terisi sama sekali
  --   · pemanggil sedang berada di dalam blok transaksi (mis. seed.sql)
  -- Versi non-concurrent bekerja di keduanya, dengan harga mengunci view
  -- sesaat — tidak masalah untuk data forum.
  when others then
    refresh materialized view public.forum_weekly_hits;
end;
$$;

-- --- RLS ---------------------------------------------------------------------

alter table public.forum_posts enable row level security;

-- Forum terbuka untuk semua pengguna yang masuk, tanpa syarat verifikasi
-- email (AUTH-02).
create policy "forum_posts_select_authenticated"
  on public.forum_posts for select
  to authenticated
  using (true);

create policy "forum_posts_insert_own"
  on public.forum_posts for insert
  to authenticated
  with check (author_id = auth.uid());

create policy "forum_posts_update_own"
  on public.forum_posts for update
  to authenticated
  using (
    author_id = auth.uid()
    or public.has_app_role(array['moderator']::public.app_role[])
  )
  with check (
    author_id = auth.uid()
    or public.has_app_role(array['moderator']::public.app_role[])
  );

create policy "forum_posts_delete_own"
  on public.forum_posts for delete
  to authenticated
  using (
    author_id = auth.uid()
    or public.has_app_role(array['moderator']::public.app_role[])
  );

alter table public.forum_comments enable row level security;

create policy "forum_comments_select_authenticated"
  on public.forum_comments for select
  to authenticated
  using (true);

-- Pengguna hanya dapat menulis komentar sebagai dirinya sendiri, dan TIDAK
-- dapat menandai komentarnya sebagai jawaban AI.
create policy "forum_comments_insert_own"
  on public.forum_comments for insert
  to authenticated
  with check (author_id = auth.uid() and not is_ai);

create policy "forum_comments_update_own"
  on public.forum_comments for update
  to authenticated
  using (
    author_id = auth.uid()
    or public.has_app_role(array['moderator']::public.app_role[])
  )
  with check (
    (author_id = auth.uid() and not is_ai)
    or public.has_app_role(array['moderator']::public.app_role[])
  );

create policy "forum_comments_delete_own"
  on public.forum_comments for delete
  to authenticated
  using (
    author_id = auth.uid()
    or public.has_app_role(array['moderator']::public.app_role[])
  );

alter table public.forum_votes enable row level security;

create policy "forum_votes_select_authenticated"
  on public.forum_votes for select
  to authenticated
  using (true);

create policy "forum_votes_insert_own"
  on public.forum_votes for insert
  to authenticated
  with check (user_id = auth.uid());

create policy "forum_votes_delete_own"
  on public.forum_votes for delete
  to authenticated
  using (user_id = auth.uid());
