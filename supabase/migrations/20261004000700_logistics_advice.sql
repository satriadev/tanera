-- ============================================================================
-- Saran Logistik AI — LOG-04 sampai LOG-07, LOG-09 (SPEC.md §9.4, §10.4).
--
-- Saran dan cache cuaca ditulis oleh `app/api/cron/logistics-advice`
-- (service role). Rute itu tidak punya sesi pengguna, jadi `delivery_points`
-- (yang memeriksa `is_transaction_party`) tidak dapat dipakai. Dua fungsi di
-- bawah khusus service role:
--
--   · `logistics_advice_input` — masukan satu pengantaran. Titik asal dan
--     tujuan SUDAH di-snap ±300 m, dan kode kelurahan (adm4) untuk BMKG
--     dicari dari titik presisi DI DALAM database (`villages`, KNN, maks
--     15 km). Titik presisi tidak pernah meninggalkan database.
--   · `logistics_advice_pending` — pengantaran `preparing`/`in_transit` yang
--     belum punya saran (jaring pengaman bila pemicu di latar gagal).
-- ============================================================================

create or replace function public.logistics_advice_input(p_delivery_id uuid)
returns table (
  delivery_id uuid,
  transaction_id uuid,
  direction public.delivery_direction,
  method public.delivery_method,
  status public.delivery_status,
  distance_m integer,
  scheduled_at timestamptz,
  origin_lat double precision,
  origin_lng double precision,
  destination_lat double precision,
  destination_lng double precision,
  origin_adm4 text,
  destination_adm4 text,
  sender_id uuid,
  receiver_id uuid,
  has_advice boolean
)
language sql
stable
security definer
set search_path = public, extensions, pg_temp
as $$
  select
    d.id,
    d.transaction_id,
    d.direction,
    d.method,
    d.status,
    d.distance_m,
    d.scheduled_at,
    st_y(public.snap_point_to_grid(d.origin_point, 300)::geometry),
    st_x(public.snap_point_to_grid(d.origin_point, 300)::geometry),
    st_y(public.snap_point_to_grid(d.destination_point, 300)::geometry),
    st_x(public.snap_point_to_grid(d.destination_point, 300)::geometry),
    (select v.code from public.villages v
      where st_dwithin(v.point, d.origin_point, 15000)
      order by v.point <-> d.origin_point limit 1),
    (select v.code from public.villages v
      where st_dwithin(v.point, d.destination_point, 15000)
      order by v.point <-> d.destination_point limit 1),
    case when d.direction = 'supplier_to_buyer' then t.supplier_id else t.buyer_id end,
    case when d.direction = 'supplier_to_buyer' then t.buyer_id else t.supplier_id end,
    exists (select 1 from public.logistics_advices a where a.delivery_id = d.id)
  from public.deliveries d
  join public.transactions t on t.id = d.transaction_id
  where d.id = p_delivery_id;
$$;

create or replace function public.logistics_advice_pending(p_limit integer default 20)
returns setof uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select d.id
    from public.deliveries d
   where d.status in ('preparing', 'in_transit')
     and d.updated_at > now() - interval '3 days'
     and not exists (select 1 from public.logistics_advices a where a.delivery_id = d.id)
   order by d.updated_at
   limit least(greatest(p_limit, 1), 100);
$$;

revoke all on function
  public.logistics_advice_input(uuid),
  public.logistics_advice_pending(integer)
from public, anon, authenticated;

grant execute on function
  public.logistics_advice_input(uuid),
  public.logistics_advice_pending(integer)
to service_role;
