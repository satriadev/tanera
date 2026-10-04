-- ============================================================================
-- Moderator dapat menyalakan/mematikan feature flag — SPEC.md §4.5, §10.7.
--
-- `/admin/flag` "mengatur feature_flags"; sebelumnya flag hanya dapat diubah
-- lewat SQL editor. Hak tulis dibatasi ke kolom `enabled` saja: kunci dan
-- catatan tetap milik migrasi. `updated_at` diisi trigger
-- `feature_flags_set_updated_at`.
-- ============================================================================

create policy "feature_flags_update_moderator"
  on public.feature_flags for update
  to authenticated
  using (public.has_app_role(array['moderator']::public.app_role[]))
  with check (public.has_app_role(array['moderator']::public.app_role[]));

grant update (enabled) on public.feature_flags to authenticated;
