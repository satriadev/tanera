-- ============================================================================
-- Forum — kunci kolom turunan dari UPDATE pengguna (FRM-03, FRM-05, FRM-06).
--
-- Kebijakan `forum_posts_update_own` / `forum_comments_update_own` dan hak
-- UPDATE tingkat tabel mengizinkan penulis mengubah KOLOM APA PUN miliknya:
-- `upvote_count`, `comment_count`, `state`, `accepted_comment_id`,
-- `ai_answered_at` (memblokir Forum Assistant), atau `post_id` komentar.
-- Padahal semua itu turunan yang hanya boleh ditulis trigger dan fungsi
-- domain (`toggle_vote`, `accept_forum_answer`, `forum_comments_maintain_post`).
--
-- Pengguna (peran `authenticated`) kini hanya dapat mengubah kolom isi:
--   forum_posts    → title, body, image_path, category_id
--   forum_comments → body
-- Fungsi `security definer` berjalan sebagai pemiliknya dan service role
-- (cron Forum Assistant) tidak terkena batasan ini.
-- ============================================================================

create or replace function public.forum_posts_guard_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if new.author_id is distinct from old.author_id
     or new.kind is distinct from old.kind
     or new.state is distinct from old.state
     or new.upvote_count is distinct from old.upvote_count
     or new.comment_count is distinct from old.comment_count
     or new.accepted_comment_id is distinct from old.accepted_comment_id
     or new.ai_answered_at is distinct from old.ai_answered_at
     or new.ai_attempts is distinct from old.ai_attempts
     or new.approx_point is distinct from old.approx_point
     or new.diagnosis_id is distinct from old.diagnosis_id
     or new.created_at is distinct from old.created_at then
    raise exception 'Hanya judul, isi, gambar, dan kategori kiriman yang dapat diubah.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger forum_posts_guard_columns
  before update on public.forum_posts
  for each row execute function public.forum_posts_guard_columns();

create or replace function public.forum_comments_guard_columns()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if new.post_id is distinct from old.post_id
     or new.author_id is distinct from old.author_id
     or new.parent_id is distinct from old.parent_id
     or new.is_ai is distinct from old.is_ai
     or new.ai_model is distinct from old.ai_model
     or new.upvote_count is distinct from old.upvote_count
     or new.created_at is distinct from old.created_at then
    raise exception 'Hanya isi komentar yang dapat diubah.'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger forum_comments_guard_columns
  before update on public.forum_comments
  for each row execute function public.forum_comments_guard_columns();
