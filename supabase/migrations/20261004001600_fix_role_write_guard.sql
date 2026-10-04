-- ============================================================================
-- Perbaikan keamanan: pengguna dapat mengubah `profiles.role` miliknya.
--
-- `current_setting('app.allow_role_write', true)` mengembalikan NULL bila
-- setting belum pernah diset — keadaan normal setiap permintaan PostgREST.
-- `NULL <> 'on'` bernilai NULL, bukan true, sehingga pengecualian tidak
-- pernah dilempar dan pengguna mana pun dapat menjadikan dirinya moderator
-- lewat `update profiles set role = 'moderator'`.
--
-- Isi fungsi sama dengan 20261003000400_profiles.sql, kecuali pemeriksaan
-- peran kini memakai coalesce. Perbandingan `= 'on'` di fungsi lain sudah
-- aman (NULL → tidak lolos).
-- ============================================================================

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
     and coalesce(current_setting('app.allow_role_write', true), '') <> 'on'
  then
    raise exception
      'Peran tidak dapat diubah dari aplikasi. Lihat DATABASE.md §1.5.'
      using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;
