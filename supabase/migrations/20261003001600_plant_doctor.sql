-- ============================================================================
-- Riwayat diagnosis AI Plant Doctor.
--
-- Memenuhi DOC-01 … DOC-09.
--
-- Invarian yang dipaksakan di sini:
--   D1 tidak ada diagnosis bila low_confidence
--   D2 `steps` berisi TEPAT 3 butir bila ada diagnosis
--   D5 gambar diagnosis tidak pernah dapat diakses publik (kebijakan storage)
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS & pgcrypto, lihat DATABASE.md §1.3

create table public.plant_diagnoses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,

  mode public.diagnosis_mode not null,

  image_path text not null,
  -- Untuk cache hasil per (hash, mode) selama 24 jam — penghematan biaya AI.
  image_hash text,

  -- Konteks opsional dari pengguna (DOC-04). Klaim pengguna yang belum
  -- diverifikasi, bukan fakta.
  context_input jsonb,

  -- Mode `disease`
  condition_name text,
  confidence numeric(4, 3),
  cause_summary text,
  steps jsonb,
  prevention text,
  retake_guidance jsonb,

  -- Mode `harvest_quality`
  sellability public.harvest_sellability,
  shelf_life_days smallint,
  observations jsonb,
  handling_notes jsonb,

  -- DOC-05: keyakinan < 60% atau bukan tanaman.
  low_confidence boolean not null default false,

  model text not null,
  marked_helpful boolean,

  created_at timestamptz not null default now(),

  constraint plant_diagnoses_confidence_range
    check (confidence is null or confidence between 0 and 1),
  constraint plant_diagnoses_shelf_life_range
    check (shelf_life_days is null or shelf_life_days between 0 and 60),

  -- D1: keyakinan rendah berarti TIDAK ADA diagnosis yang ditampilkan.
  constraint plant_diagnoses_low_confidence_has_no_result
    check (
      not low_confidence
      or (condition_name is null and steps is null and sellability is null)
    ),

  -- D2: tepat tiga langkah. Keluaran dengan jumlah lain diperlakukan sebagai
  -- kegagalan, bukan data yang ditambal.
  constraint plant_diagnoses_steps_exactly_three
    check (
      steps is null
      or (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) = 3)
    ),

  -- Diagnosis penyakit yang berhasil wajib lengkap.
  constraint plant_diagnoses_disease_complete
    check (
      mode <> 'disease'
      or low_confidence
      or (condition_name is not null and steps is not null and confidence is not null)
    ),

  -- Mode kualitas panen tidak memakai kolom penyakit.
  constraint plant_diagnoses_harvest_fields
    check (
      mode <> 'harvest_quality'
      or (condition_name is null and steps is null)
    )
);

comment on table public.plant_diagnoses is
  'Riwayat diagnosis per pengguna. RLS hanya pemilik; gambar di bucket privat plant-scans.';
comment on column public.plant_diagnoses.steps is
  'Tepat 3 langkah penanganan organik (DOC-03). Dipaksakan constraint, bukan hanya skema Zod.';
comment on column public.plant_diagnoses.context_input is
  'Konteks yang diisi pengguna. Klaim yang belum diverifikasi — prompt menyebutkannya begitu.';

create index plant_diagnoses_user_idx
  on public.plant_diagnoses (user_id, created_at desc);
-- Dipakai cache hasil per gambar.
create index plant_diagnoses_hash_idx
  on public.plant_diagnoses (image_hash, mode, created_at desc)
  where image_hash is not null;

-- Melengkapi tautan dari kiriman forum (DOC-07).
alter table public.forum_posts
  add constraint forum_posts_diagnosis_fk
  foreign key (diagnosis_id)
  references public.plant_diagnoses (id)
  on delete set null;

-- --- RLS ---------------------------------------------------------------------

alter table public.plant_diagnoses enable row level security;

-- Hanya pemilik. Diagnosis adalah data pribadi: foto pekarangan seseorang
-- beserta masalah yang sedang dialaminya.
create policy "plant_diagnoses_select_own"
  on public.plant_diagnoses for select
  to authenticated
  using (user_id = auth.uid());

create policy "plant_diagnoses_insert_own"
  on public.plant_diagnoses for insert
  to authenticated
  with check (user_id = auth.uid());

-- Satu-satunya pembaruan yang masuk akal: menandai hasil membantu atau tidak.
create policy "plant_diagnoses_update_own"
  on public.plant_diagnoses for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "plant_diagnoses_delete_own"
  on public.plant_diagnoses for delete
  to authenticated
  using (user_id = auth.uid());
