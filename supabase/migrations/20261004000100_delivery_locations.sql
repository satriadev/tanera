-- ============================================================================
-- Lokasi pada jejak pengantaran.
--
-- Memenuhi LOG-10 (SPEC.md §2.4): setiap tahap pengantaran dapat membawa
-- lokasi pengantar, dan pengantar dapat melaporkan lokasi di tengah jalan
-- tanpa mengubah tahap. Keduanya tercatat di `delivery_events` yang
-- hanya-tambah, sehingga riwayat posisi tidak dapat diubah belakangan.
--
-- Lokasi SELALU opsional. Pengantar yang hanya melapor sekali — biasanya saat
-- sudah tiba — tetap sah; tanpa laporan, peta memakai tahap dan jadwal.
--
-- Privasi (SPEC.md §9.9): hanya titik yang SUDAH di-snap grid ±300 m yang
-- disimpan. Titik presisi dari perangkat tidak pernah ditulis ke tabel; ia
-- di-snap di dalam fungsi sebelum insert, dan trigger memastikannya lagi.
-- ============================================================================

set search_path = public, extensions;  -- tipe PostGIS, lihat DATABASE.md §1.3

-- --- Kolom baru di delivery_events ------------------------------------------

alter table public.delivery_events
  -- `status`   : baris perubahan tahap (perilaku lama, default)
  -- `location` : laporan lokasi saja; `status` berisi tahap saat dilaporkan
  add column kind text not null default 'status',
  add column approx_point geography (Point, 4326),
  -- Akurasi yang dilaporkan perangkat, dibulatkan ke meter. Disimpan supaya
  -- laporan yang meragukan (mis. ±2 km) dapat ditandai di UI.
  add column accuracy_m integer;

alter table public.delivery_events
  add constraint delivery_events_kind_valid
    check (kind in ('status', 'location')),
  add constraint delivery_events_location_has_point
    check (kind <> 'location' or approx_point is not null),
  add constraint delivery_events_accuracy_range
    check (accuracy_m is null or accuracy_m between 0 and 5000),
  add constraint delivery_events_accuracy_needs_point
    check (accuracy_m is null or approx_point is not null);

comment on column public.delivery_events.approx_point is
  'Lokasi pengantar saat peristiwa dicatat, SUDAH di-snap grid ±300 m. NULL = tidak dilaporkan.';

-- Titik terakhir per pengantaran — dibaca setiap kali peta dibuka.
create index delivery_events_last_point_idx
  on public.delivery_events (delivery_id, created_at desc)
  where approx_point is not null;

-- --- Snap otomatis -----------------------------------------------------------

-- Lapis kedua di belakang fungsi: insert dari jalur mana pun (termasuk
-- service_role) tetap tidak dapat menyimpan titik presisi.
create or replace function public.delivery_events_snap_point()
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

create trigger delivery_events_snap_point
  before insert on public.delivery_events
  for each row execute function public.delivery_events_snap_point();

-- --- Pembantu ----------------------------------------------------------------

-- Titik dari masukan perangkat, atau NULL bila tidak dilaporkan. Melempar
-- bila hanya separuh koordinat dikirim atau nilainya di luar jangkauan.
create or replace function public.delivery_point_from_input(
  p_lat double precision,
  p_lng double precision
)
returns geography
language plpgsql
immutable
set search_path = public, extensions, pg_temp
as $$
begin
  if p_lat is null and p_lng is null then
    return null;
  end if;
  if p_lat is null or p_lng is null then
    raise exception 'Koordinat harus lengkap: lintang dan bujur.'
      using errcode = 'invalid_parameter_value';
  end if;
  if p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Koordinat di luar jangkauan.'
      using errcode = 'invalid_parameter_value';
  end if;
  return public.snap_point_to_grid(
    st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography,
    300
  );
end;
$$;

-- --- advance_delivery: menerima lokasi opsional -----------------------------

-- Tanda tangan berubah, jadi versi lama dihapus — bukan ditimpa — agar tidak
-- ada dua overload yang membuat panggilan `rpc` ambigu.
drop function public.advance_delivery(uuid, public.delivery_status, text);

create or replace function public.advance_delivery(
  p_delivery_id uuid,
  p_to_status public.delivery_status,
  p_note text default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_accuracy_m integer default null
)
returns public.delivery_status
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_delivery public.deliveries;
  v_tx public.transactions;
  v_mover uuid;
  v_order_current integer;
  v_order_target integer;
  v_point extensions.geography := public.delivery_point_from_input(p_lat, p_lng);
begin
  select * into v_delivery from public.deliveries where id = p_delivery_id for update;
  if not found then
    raise exception 'Pengantaran tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  select * into v_tx from public.transactions where id = v_delivery.transaction_id;

  if v_me not in (v_tx.supplier_id, v_tx.buyer_id) then
    raise exception 'Hanya pihak dalam transaksi ini yang dapat mengubah pengantaran.'
      using errcode = 'insufficient_privilege';
  end if;

  -- Pihak yang mengantar bergantung arah. Pada barter, pembeli juga menjadi
  -- pengantar untuk arah sebaliknya.
  v_mover := case v_delivery.direction
    when 'supplier_to_buyer' then v_tx.supplier_id
    else v_tx.buyer_id
  end;

  -- `received` adalah hak penerima, bukan pengantar (LOG-02). Dan itu lewat
  -- confirm_receipt(), bukan fungsi ini.
  if p_to_status = 'received' then
    raise exception 'Penerimaan dikonfirmasi lewat confirm_receipt(), bukan advance_delivery().'
      using errcode = 'restrict_violation';
  end if;

  if v_me <> v_mover then
    raise exception 'Tahap ini hanya dapat dijalankan oleh pihak pengantar.'
      using errcode = 'insufficient_privilege';
  end if;

  v_order_current := array_position(
    enum_range(null::public.delivery_status)::text[], v_delivery.status::text
  );
  v_order_target := array_position(
    enum_range(null::public.delivery_status)::text[], p_to_status::text
  );

  if v_order_target <= v_order_current then
    raise exception 'Tahap pengantaran tidak dapat diulang atau dimundurkan.'
      using errcode = 'restrict_violation';
  end if;

  -- Satu langkah ke depan, kecuali `buyer_pickup` yang memang melewati
  -- tahap `in_transit`.
  if v_order_target > v_order_current + 1
     and not (v_delivery.method = 'buyer_pickup' and p_to_status = 'arrived')
  then
    raise exception 'Tahap pengantaran tidak berurutan.'
      using errcode = 'restrict_violation';
  end if;

  update public.deliveries
     set status = p_to_status,
         eta_at = case when p_to_status = 'in_transit'
                       then now() + interval '2 hours' else eta_at end
   where id = p_delivery_id;

  insert into public.delivery_events (
    delivery_id, status, actor_id, note, kind, approx_point, accuracy_m
  )
  values (
    p_delivery_id, p_to_status, v_me, p_note, 'status', v_point,
    case when v_point is null then null else p_accuracy_m end
  );

  perform set_config('app.actor_id', v_me::text, true);

  -- Status transaksi mengikuti tahap pengantaran yang PALING BELAKANG, agar
  -- pada barter ia tidak melompat sebelum kedua arah siap.
  update public.transactions t
     set status = sub.slowest::public.transaction_status
    from (
      select min(
        array_position(
          array['awaiting_confirmation','preparing','in_transit','arrived','received'],
          d.status::text
        )
      ) as idx,
      (array['preparing','preparing','in_transit','arrived','received'])[
        min(
          array_position(
            array['awaiting_confirmation','preparing','in_transit','arrived','received'],
            d.status::text
          )
        )
      ] as slowest
      from public.deliveries d
      where d.transaction_id = v_delivery.transaction_id
    ) sub
   where t.id = v_delivery.transaction_id
     and t.status not in ('cancelled', 'completed')
     and public.transaction_transition_allowed(t.status, sub.slowest::public.transaction_status);

  perform public.create_notification(
    case when v_me = v_tx.supplier_id then v_tx.buyer_id else v_tx.supplier_id end,
    'delivery_update',
    'Status pengantaran diperbarui',
    '/transaksi/' || v_tx.id
  );

  return p_to_status;
end;
$$;

-- --- record_delivery_location: laporan lokasi tanpa mengubah tahap ---------

-- Hanya pengantar, hanya selama barang masih bergerak atau menunggu diambil.
-- Tidak mengubah `deliveries` dan tidak mengirim notifikasi — penerima
-- melihatnya di peta, bukan sebagai gangguan.
create or replace function public.record_delivery_location(
  p_delivery_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m integer default null,
  p_note text default null
)
returns bigint
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_me uuid := auth.uid();
  v_delivery public.deliveries;
  v_tx public.transactions;
  v_mover uuid;
  v_point extensions.geography := public.delivery_point_from_input(p_lat, p_lng);
  v_id bigint;
begin
  if v_point is null then
    raise exception 'Lokasi wajib diisi untuk laporan lokasi.'
      using errcode = 'invalid_parameter_value';
  end if;

  select * into v_delivery from public.deliveries where id = p_delivery_id;
  if not found then
    raise exception 'Pengantaran tidak ditemukan.' using errcode = 'no_data_found';
  end if;

  select * into v_tx from public.transactions where id = v_delivery.transaction_id;

  v_mover := case v_delivery.direction
    when 'supplier_to_buyer' then v_tx.supplier_id
    else v_tx.buyer_id
  end;

  if v_me is distinct from v_mover then
    raise exception 'Lokasi hanya dapat dilaporkan oleh pihak pengantar.'
      using errcode = 'insufficient_privilege';
  end if;

  if v_delivery.status not in ('preparing', 'in_transit', 'arrived')
     or v_tx.status in ('cancelled', 'completed')
  then
    raise exception 'Lokasi hanya dapat dilaporkan selama pengantaran berjalan.'
      using errcode = 'restrict_violation';
  end if;

  insert into public.delivery_events (
    delivery_id, status, actor_id, note, kind, approx_point, accuracy_m
  )
  values (
    p_delivery_id, v_delivery.status, v_me, p_note, 'location', v_point, p_accuracy_m
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- --- Hak panggil -------------------------------------------------------------

grant execute on function
  public.advance_delivery(
    uuid, public.delivery_status, text, double precision, double precision, integer
  ),
  public.record_delivery_location(uuid, double precision, double precision, integer, text)
to authenticated;
