-- ============================================================================
-- Notifikasi dalam aplikasi dan preferensinya.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,

  kind public.notification_kind not null,
  title text not null,
  body text,
  -- Notifikasi tanpa tujuan tidak berguna; karena itu wajib.
  link_path text not null,

  read_at timestamptz,
  created_at timestamptz not null default now(),

  constraint notifications_link_is_internal
    check (link_path like '/%' and link_path not like '//%')
);

comment on column public.notifications.link_path is
  'Path internal tujuan. Wajib diawali "/" dan bukan "//" — notifikasi tidak boleh mengarah ke luar Tanera.';

create index notifications_user_unread_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;
create index notifications_user_idx
  on public.notifications (user_id, created_at desc);

create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  transaction boolean not null default true,
  chat boolean not null default true,
  forum boolean not null default true,
  weather boolean not null default true,
  updated_at timestamptz not null default now()
);

create trigger notification_preferences_set_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

-- --- Pembuatan notifikasi ----------------------------------------------------

-- Fitur lain memakai fungsi ini, bukan menulis tabelnya langsung — agar
-- preferensi pengguna selalu dihormati di satu tempat.
create or replace function public.create_notification(
  p_user_id uuid,
  p_kind public.notification_kind,
  p_title text,
  p_link_path text,
  p_body text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_prefs public.notification_preferences;
  v_allowed boolean := true;
  v_id uuid;
begin
  select * into v_prefs
    from public.notification_preferences
   where user_id = p_user_id;

  if found then
    v_allowed := case p_kind
      when 'new_message' then v_prefs.chat
      when 'forum_reply' then v_prefs.forum
      when 'forum_ai_answer' then v_prefs.forum
      when 'weather_alert' then v_prefs.weather
      else v_prefs.transaction
    end;
  end if;

  if not v_allowed then
    return null;
  end if;

  insert into public.notifications (user_id, kind, title, body, link_path)
  values (p_user_id, p_kind, p_title, p_body, p_link_path)
  returning id into v_id;

  return v_id;
end;
$$;

-- --- RLS ---------------------------------------------------------------------

alter table public.notifications enable row level security;

create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

-- Hanya penandaan sudah-dibaca. Tidak ada kebijakan INSERT: notifikasi
-- dibuat create_notification(), bukan oleh pengguna.
create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notifications_delete_own"
  on public.notifications for delete
  to authenticated
  using (user_id = auth.uid());

alter table public.notification_preferences enable row level security;

create policy "notification_preferences_all_own"
  on public.notification_preferences for all
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
