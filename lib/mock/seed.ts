import "server-only";

import type { Json, Tables } from "@/types/database";

import type { MockDb, MockListing, MockProfile, MockViewer } from "./db";
import { fillDeliveryPoints, pointAlongDelivery } from "./places";

/**
 * Data contoh untuk database tiruan — HAPUS bersama `lib/mock/`.
 *
 * Mengikuti pola `supabase/seed.sql`: transaksi sengaja berada pada tahap
 * berbeda agar setiap keadaan antarmuka dapat dilihat tanpa menyiapkan data.
 * Pengguna yang masuk (`viewer`) menjadi salah satu pihak di semuanya.
 *
 * | #   | Jenis  | Peran Anda | Status              | Yang dapat dicoba                              |
 * | --- | ------ | ---------- | ------------------- | ---------------------------------------------- |
 * | T0  | —      | pembeli    | obrolan tanpa tx    | Tanya supplier, mulai pembelian/barter         |
 * | T1  | jual   | pembeli    | `negotiating`       | Buat Kesepakatan                               |
 * | T2  | jual   | pembeli    | `agreement_pending` | Riwayat versi; ACC → terkunci → bayar          |
 * | T3  | jual   | penjual    | `paid_in_escrow`    | Mulai Proses → Saran Logistik AI (pop-up)      |
 * | T4  | jual   | pembeli    | `in_transit`        | Tracking bar, cuaca, menunggu tiba             |
 * | T5  | jual   | pembeli    | `arrived` (ambil)   | Konfirmasi Penerimaan, hitung mundur 72 jam    |
 * | T6  | jual   | pembeli    | `completed`         | Beri Ulasan                                    |
 * | T7  | barter | penawar    | `agreement_pending` | Barter + uang penyeimbang, ACC, bayar selisih  |
 * | T8  | barter | pemilik    | `preparing`         | Dua arah pengantaran, saran tanpa data cuaca   |
 * | T9  | jual   | pembeli    | `cancelled`         | Keadaan dibatalkan                             |
 * | T10 | jual   | penjual    | `completed`         | Buku besar lengkap, ulasan diterima            |
 */

/** UUID v4 yang valid dan mudah dikenali: `00000000-0000-4000-8000-000000000301`. */
function uid(n: number): string {
  return `00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`;
}

const HOUR = 60 * 60 * 1000;

function ago(hours: number): string {
  return new Date(Date.now() - hours * HOUR).toISOString();
}

function ahead(hours: number): string {
  return new Date(Date.now() + hours * HOUR).toISOString();
}

function fee(amount: number): number {
  return Math.round((amount * 2) / 100);
}

/* --- Identitas tetap ------------------------------------------------------ */

export const MOCK_IDS = {
  sri: uid(101),
  bayu: uid(102),
  rizky: uid(103),
  maya: uid(104),
  dedi: uid(105),

  listingCabai: uid(201),
  listingTomat: uid(202),
  listingKangkung: uid(203),
  listingBeras: uid(204),
  listingLabu: uid(205),
  listingSelada: uid(206),
  listingJahe: uid(207),
  listingTelur: uid(208),
  listingPisang: uid(209),
  listingKelor: uid(210),
} as const;

export function seedMockDb(viewer: MockViewer): MockDb {
  const me = viewer.id;
  const { sri, bayu, rizky, maya, dedi } = MOCK_IDS;
  const meName = viewer.fullName ?? "Warga Tanera";

  const profiles: MockProfile[] = [
    {
      id: me,
      username: viewer.username ?? "anda",
      full_name: viewer.fullName ?? "Warga Tanera",
      avatar_url: null,
      area_label: "Cicaheum",
      trust_score: 72,
      completed_transactions: 4,
      phone: "0812-2000-1100",
    },
    profile(sri, "sri_kebun", "Sri Wahyuni", "Sukamaju", 82, 14, "0813-2211-4050"),
    profile(bayu, "bayu_tukar", "Bayu Pratama", "Cibeunying", 77, 9, "0857-1180-2290"),
    profile(rizky, "rizky_r", "Rizky Ramadhan", "Antapani", 68, 3, "0821-7740-1103"),
    profile(
      maya,
      "maya_hidroponik",
      "Maya Lestari",
      "Arcamanik",
      85,
      11,
      "0812-9033-5521",
    ),
    profile(dedi, "dedi_tani", "Dedi Kurniawan", "Ujungberung", 91, 26, "0838-4410-7712"),
  ];

  const categories = [
    { id: uid(1501), name: "Sayuran Buah" },
    { id: uid(1502), name: "Sayuran Daun" },
    { id: uid(1503), name: "Beras & Biji-bijian" },
    { id: uid(1504), name: "Rempah" },
    { id: uid(1505), name: "Telur & Unggas" },
    { id: uid(1506), name: "Buah" },
  ];
  const [catBuah, catDaun, catBeras, catRempah, catTelur, catBuahan] = categories.map(
    (c) => c.id,
  ) as [string, string, string, string, string, string];

  const listings: MockListing[] = [
    listing(
      MOCK_IDS.listingCabai,
      sri,
      "Cabai rawit merah",
      catBuah,
      "kg",
      12,
      "both",
      105000,
      105000,
      "Sukamaju",
    ),
    listing(
      MOCK_IDS.listingTomat,
      sri,
      "Tomat ceri",
      catBuah,
      "kg",
      6,
      "sell",
      28000,
      null,
      "Sukamaju",
    ),
    listing(
      MOCK_IDS.listingKangkung,
      me,
      "Kangkung hidroponik",
      catDaun,
      "ikat",
      40,
      "both",
      6000,
      5500,
      "Cicaheum",
    ),
    listing(
      MOCK_IDS.listingBeras,
      dedi,
      "Beras merah organik",
      catBeras,
      "kg",
      50,
      "sell",
      24000,
      null,
      "Ujungberung",
    ),
    listing(
      MOCK_IDS.listingLabu,
      bayu,
      "Labu siam",
      catBuah,
      "buah",
      30,
      "barter",
      null,
      4000,
      "Cibeunying",
    ),
    listing(
      MOCK_IDS.listingSelada,
      maya,
      "Selada romaine",
      catDaun,
      "ikat",
      20,
      "both",
      7000,
      7000,
      "Arcamanik",
    ),
    listing(
      MOCK_IDS.listingJahe,
      dedi,
      "Jahe merah",
      catRempah,
      "kg",
      8,
      "sell",
      30000,
      null,
      "Ujungberung",
    ),
    listing(
      MOCK_IDS.listingTelur,
      me,
      "Telur ayam kampung",
      catTelur,
      "butir",
      120,
      "sell",
      2500,
      null,
      "Cicaheum",
    ),
    listing(
      MOCK_IDS.listingPisang,
      rizky,
      "Pisang kepok",
      catBuahan,
      "buah",
      0,
      "sell",
      1500,
      null,
      "Antapani",
    ),
    listing(
      MOCK_IDS.listingKelor,
      bayu,
      "Daun kelor segar",
      catDaun,
      "ikat",
      25,
      "both",
      5000,
      5000,
      "Cibeunying",
    ),
  ];
  // Kuantitas ditahan oleh transaksi yang kesepakatannya sudah terkunci (BR-08).
  reserve(listings, MOCK_IDS.listingKangkung, 10);
  reserve(listings, MOCK_IDS.listingBeras, 5);
  reserve(listings, MOCK_IDS.listingSelada, 4);

  const private_locations = [
    { user_id: me, address_detail: "Jl. Cicaheum Indah No. 7, RT 02/RW 04" },
    { user_id: sri, address_detail: "Jl. Sukamaju Raya No. 14, RT 03/RW 05" },
    { user_id: bayu, address_detail: "Gg. Kenanga II No. 3, Cibeunying" },
    { user_id: rizky, address_detail: "Jl. Antapani Lama No. 22" },
    { user_id: maya, address_detail: "Komp. Arcamanik Endah Blok C-9" },
    { user_id: dedi, address_detail: "Kp. Cilengkrang RT 01/RW 07, Ujungberung" },
  ];

  const inventory_items: Tables<"inventory_items">[] = [
    inventory(
      uid(901),
      me,
      "Telur ayam kampung",
      catTelur,
      "butir",
      30,
      2300,
      MOCK_IDS.listingTelur,
    ),
    inventory(
      uid(902),
      me,
      "Kangkung hidroponik",
      catDaun,
      "ikat",
      30,
      5500,
      MOCK_IDS.listingKangkung,
    ),
    inventory(uid(903), me, "Jahe merah", catRempah, "kg", 2, 30000, null),
    inventory(uid(904), me, "Daun bawang", catDaun, "ikat", 10, 4000, null),
    inventory(uid(905), me, "Cabai hijau besar", catBuah, "kg", 1.5, 26000, null),
  ];

  const db: MockDb = {
    viewerId: me,
    profiles,
    categories,
    listings,
    private_locations,
    inventory_items,
    transactions: [],
    transaction_events: [],
    agreements: [],
    agreement_signatures: [],
    barter_offers: [],
    barter_offer_items: [],
    payments: [],
    escrow_ledger: [],
    deliveries: [],
    delivery_events: [],
    weather_snapshots: [],
    logistics_advices: [],
    chat_threads: [],
    chat_messages: [],
    reviews: [],
    sequence: 1000,
  };

  const seq = () => {
    db.sequence += 1;
    return db.sequence;
  };

  /* --- Pembantu penulis baris -------------------------------------------- */

  function thread(
    id: string,
    listingId: string,
    supplierId: string,
    buyerId: string,
    transactionId: string | null,
    createdHoursAgo: number,
    lastReadHoursAgo: { supplier: number | null; buyer: number | null },
  ) {
    db.chat_threads.push({
      id,
      listing_id: listingId,
      supplier_id: supplierId,
      buyer_id: buyerId,
      transaction_id: transactionId,
      last_message_at: null,
      supplier_last_read_at:
        lastReadHoursAgo.supplier === null ? null : ago(lastReadHoursAgo.supplier),
      buyer_last_read_at:
        lastReadHoursAgo.buyer === null ? null : ago(lastReadHoursAgo.buyer),
      created_at: ago(createdHoursAgo),
      updated_at: ago(createdHoursAgo),
    });
  }

  let messageCounter = 6000;
  function message(
    threadId: string,
    senderId: string | null,
    hoursAgo: number,
    body: string | null,
    extra: Partial<Tables<"chat_messages">> = {},
  ) {
    messageCounter += 1;
    const createdAt = ago(hoursAgo);
    db.chat_messages.push({
      id: uid(messageCounter),
      thread_id: threadId,
      sender_id: senderId,
      kind: senderId === null ? "system" : "text",
      body,
      attachment_path: null,
      agreement_id: null,
      created_at: createdAt,
      ...extra,
    });
    const target = db.chat_threads.find((t) => t.id === threadId);
    if (target && (!target.last_message_at || target.last_message_at < createdAt)) {
      target.last_message_at = createdAt;
    }
  }

  function transaction(
    row: Partial<Tables<"transactions">> &
      Pick<
        Tables<"transactions">,
        "id" | "type" | "status" | "listing_id" | "supplier_id" | "buyer_id"
      >,
    createdHoursAgo: number,
  ) {
    db.transactions.push({
      quantity: null,
      unit_price: null,
      total_amount: 0,
      service_fee: 0,
      escrow_state: "none",
      current_agreement_id: null,
      cancelled_by: null,
      cancel_reason: null,
      completed_at: null,
      created_at: ago(createdHoursAgo),
      updated_at: ago(createdHoursAgo),
      ...row,
    });
  }

  function event(
    transactionId: string,
    from: Tables<"transaction_events">["from_status"],
    to: Tables<"transaction_events">["to_status"],
    actorId: string | null,
    hoursAgo: number,
    note: string | null = null,
  ) {
    db.transaction_events.push({
      id: seq(),
      transaction_id: transactionId,
      from_status: from,
      to_status: to,
      actor_id: actorId,
      note,
      created_at: ago(hoursAgo),
    });
  }

  function agreement(
    row: Pick<
      Tables<"agreements">,
      | "id"
      | "transaction_id"
      | "version"
      | "state"
      | "terms"
      | "delivery_method"
      | "created_by"
    > &
      Partial<Tables<"agreements">>,
    createdHoursAgo: number,
  ) {
    db.agreements.push({
      scheduled_at: null,
      note: null,
      locked_at: null,
      superseded_by: null,
      created_at: ago(createdHoursAgo),
      updated_at: ago(createdHoursAgo),
      ...row,
    });
  }

  function signature(agreementId: string, signerId: string, hoursAgo: number) {
    db.agreement_signatures.push({
      agreement_id: agreementId,
      signer_id: signerId,
      signed_at: ago(hoursAgo),
      ip_hash: `${signerId.slice(-4)}a9c2f1e07b${agreementId.slice(-3)}`,
    });
  }

  function delivery(
    row: Pick<
      Tables<"deliveries">,
      "id" | "transaction_id" | "direction" | "method" | "status"
    > &
      Partial<Tables<"deliveries">>,
    createdHoursAgo: number,
  ) {
    db.deliveries.push({
      origin_point: null,
      destination_point: null,
      distance_m: null,
      scheduled_at: null,
      eta_at: null,
      received_at: null,
      created_at: ago(createdHoursAgo),
      updated_at: ago(createdHoursAgo),
      ...row,
    });
  }

  function deliveryEvent(
    deliveryId: string,
    status: Tables<"delivery_events">["status"],
    actorId: string | null,
    hoursAgo: number,
    note: string | null = null,
    location: {
      fraction: number;
      accuracyM: number;
      kind?: "status" | "location";
    } | null = null,
  ) {
    const row = db.deliveries.find((d) => d.id === deliveryId);
    db.delivery_events.push({
      id: seq(),
      delivery_id: deliveryId,
      status,
      actor_id: actorId,
      note,
      kind: location?.kind ?? "status",
      approx_point:
        location && row ? pointAlongDelivery(db, row, location.fraction) : null,
      accuracy_m: location ? location.accuracyM : null,
      created_at: ago(hoursAgo),
    });
  }

  function ledger(
    transactionId: string,
    kind: Tables<"escrow_ledger">["kind"],
    amount: number,
    hoursAgo: number,
    reason: string,
    paymentId: string | null = null,
  ) {
    db.escrow_ledger.push({
      id: seq(),
      transaction_id: transactionId,
      kind,
      amount,
      actor_id: null,
      reason,
      payment_id: paymentId,
      created_at: ago(hoursAgo),
    });
  }

  function payment(
    id: string,
    transactionId: string,
    amount: number,
    paidHoursAgo: number,
  ) {
    db.payments.push({
      id,
      transaction_id: transactionId,
      provider: "midtrans",
      provider_order_id: `TNR-${id.slice(-6)}`,
      provider_transaction_id: `mt-${id.slice(-8)}`,
      amount,
      status: "paid",
      method: "qris",
      paid_at: ago(paidHoursAgo),
      raw_notification: null,
      created_at: ago(paidHoursAgo + 0.2),
      updated_at: ago(paidHoursAgo),
    });
  }

  function weather(id: string, deliveryId: string, forecast: Json, hoursAgo: number) {
    db.weather_snapshots.push({
      id,
      delivery_id: deliveryId,
      grid_cell: `grid-${deliveryId.slice(-3)}`,
      provider: "bmkg",
      forecast,
      valid_from: ago(hoursAgo),
      valid_to: ahead(6),
      fetched_at: ago(hoursAgo),
    });
  }

  function advice(
    row: Pick<
      Tables<"logistics_advices">,
      "id" | "delivery_id" | "severity" | "summary" | "tips"
    > &
      Partial<Tables<"logistics_advices">>,
    hoursAgo: number,
  ) {
    db.logistics_advices.push({
      weather_snapshot_id: null,
      model: "mock",
      shown_at: null,
      created_at: ago(hoursAgo),
      ...row,
    });
  }

  /* --- T0: obrolan tanpa transaksi --------------------------------------- */

  const th0 = uid(500);
  thread(th0, MOCK_IDS.listingKelor, bayu, me, null, 30, { supplier: 2, buyer: 26 });
  message(th0, me, 29, "Permisi Pak, daun kelornya dipetik kapan ya?");
  message(th0, bayu, 28, "Dipetik tiap pagi, Bu. Kalau mau ambil sore masih segar.");
  message(th0, bayu, 3, "Besok pagi saya petik lagi, kalau jadi kabari saja.");

  /* --- T1: jual-beli, negosiasi ----------------------------------------- */

  const t1 = uid(301);
  transaction(
    {
      id: t1,
      type: "sale",
      status: "negotiating",
      listing_id: MOCK_IDS.listingCabai,
      supplier_id: sri,
      buyer_id: me,
      quantity: 2,
      unit_price: 105000,
      total_amount: 210000,
    },
    6,
  );
  event(t1, null, "negotiating", me, 6);
  const th1 = uid(501);
  thread(th1, MOCK_IDS.listingCabai, sri, me, t1, 6, { supplier: 1, buyer: 2 });
  message(th1, null, 6, `${meName} memulai pembelian 2 kg Cabai rawit merah.`);
  message(th1, me, 6, "Bu Sri, cabainya masih ada 2 kg?");
  message(th1, sri, 5, "Masih, Bu. Baru dipetik kemarin sore, merahnya rata.");
  message(th1, me, 5, "Bisa diantar besok pagi? Rumah saya di Cicaheum.");
  message(th1, sri, 1.5, "Bisa, sekitar jam 8. Silakan dibuatkan kesepakatannya ya.");

  /* --- T2: jual-beli, kesepakatan menunggu ACC Anda (ada revisi) --------- */

  const t2 = uid(302);
  const a2v1 = uid(401);
  const a2v2 = uid(402);
  transaction(
    {
      id: t2,
      type: "sale",
      status: "agreement_pending",
      listing_id: MOCK_IDS.listingTomat,
      supplier_id: sri,
      buyer_id: me,
      quantity: 3,
      unit_price: 28000,
      total_amount: 84000,
      service_fee: fee(84000),
      current_agreement_id: a2v2,
    },
    30,
  );
  event(t2, null, "negotiating", me, 30);
  event(t2, "negotiating", "agreement_pending", me, 26);
  event(
    t2,
    "agreement_pending",
    "agreement_pending",
    sri,
    4,
    "Kesepakatan direvisi ke versi 2",
  );
  agreement(
    {
      id: a2v1,
      transaction_id: t2,
      version: 1,
      state: "superseded",
      terms: saleTerms("Tomat ceri", 2, "kg", 30000),
      delivery_method: "buyer_pickup",
      scheduled_at: ahead(20),
      created_by: me,
      superseded_by: a2v2,
    },
    26,
  );
  agreement(
    {
      id: a2v2,
      transaction_id: t2,
      version: 2,
      state: "pending_signatures",
      terms: saleTerms("Tomat ceri", 3, "kg", 28000),
      delivery_method: "seller_delivery",
      scheduled_at: ahead(22),
      note: "Diantar pagi sebelum jam 9. Tomat dikemas dalam wadah plastik berlubang.",
      created_by: sri,
    },
    4,
  );
  signature(a2v2, sri, 3.9);
  const th2 = uid(502);
  thread(th2, MOCK_IDS.listingTomat, sri, me, t2, 30, { supplier: 3, buyer: 20 });
  message(th2, null, 30, `${meName} memulai pembelian 2 kg Tomat ceri.`);
  message(th2, me, 29, "Bu, tomat cerinya 2 kg saya ambil sendiri ya.");
  message(th2, me, 26, null, { kind: "agreement", agreement_id: a2v1 });
  message(
    th2,
    sri,
    6,
    "Bu, kalau ambil 3 kg saya kasih 28 ribu per kilo, saya antar sekalian.",
  );
  message(th2, me, 5, "Boleh Bu, ubah saja kesepakatannya.");
  message(
    th2,
    null,
    4,
    "Sri Wahyuni mengubah kesepakatan menjadi versi 2. Persetujuan versi 1 dibatalkan.",
  );
  message(th2, sri, 4, null, { kind: "agreement", agreement_id: a2v2 });
  message(th2, null, 3.9, "Sri Wahyuni menyetujui kesepakatan versi 2.");

  /* --- T3: Anda menjual, dana sudah ditahan, siap Mulai Proses ------------ */

  const t3 = uid(303);
  const a3 = uid(403);
  const d3 = uid(703);
  const p3 = uid(803);
  transaction(
    {
      id: t3,
      type: "sale",
      status: "paid_in_escrow",
      listing_id: MOCK_IDS.listingKangkung,
      supplier_id: me,
      buyer_id: rizky,
      quantity: 10,
      unit_price: 6000,
      total_amount: 60000,
      service_fee: fee(60000),
      escrow_state: "held",
      current_agreement_id: a3,
    },
    40,
  );
  event(t3, null, "negotiating", rizky, 40);
  event(t3, "negotiating", "agreement_pending", rizky, 30);
  event(t3, "agreement_pending", "agreement_signed", me, 26);
  event(t3, "agreement_signed", "awaiting_payment", null, 26);
  event(t3, "awaiting_payment", "paid_in_escrow", null, 2, "Pembayaran QRIS diterima");
  agreement(
    {
      id: a3,
      transaction_id: t3,
      version: 1,
      state: "locked",
      terms: saleTerms("Kangkung hidroponik", 10, "ikat", 6000),
      delivery_method: "seller_delivery",
      scheduled_at: ahead(5),
      note: "Diantar ke warung depan gang, titip ke Bu Ani bila saya tidak di rumah.",
      created_by: rizky,
      locked_at: ago(26),
    },
    30,
  );
  signature(a3, rizky, 29);
  signature(a3, me, 26);
  payment(p3, t3, 60000, 2);
  ledger(t3, "hold", 60000, 2, `Dana ditahan dari pembayaran TNR-${p3.slice(-6)}`, p3);
  delivery(
    {
      id: d3,
      transaction_id: t3,
      direction: "supplier_to_buyer",
      method: "seller_delivery",
      status: "awaiting_confirmation",
      distance_m: 3200,
      scheduled_at: ahead(5),
    },
    26,
  );
  const th3 = uid(503);
  thread(th3, MOCK_IDS.listingKangkung, me, rizky, t3, 40, { supplier: 3, buyer: 1 });
  message(th3, null, 40, "Rizky Ramadhan memulai pembelian 10 ikat Kangkung hidroponik.");
  message(th3, rizky, 39, "Kak, kangkungnya buat warung, bisa 10 ikat?");
  message(th3, me, 38, "Bisa, Mas. Saya buatkan nanti sore setelah panen.");
  message(th3, rizky, 30, null, { kind: "agreement", agreement_id: a3 });
  message(th3, null, 26, "Kesepakatan versi 1 disetujui kedua pihak.");
  message(
    th3,
    null,
    2,
    "Pembayaran diterima dan ditahan Tanera. Penjual dapat mulai memproses pesanan.",
  );
  message(th3, rizky, 1.8, "Sudah saya bayar ya Kak.");

  /* --- T4: Anda membeli, sedang dalam perjalanan ------------------------- */

  const t4 = uid(304);
  const a4 = uid(404);
  const d4 = uid(704);
  const p4 = uid(804);
  transaction(
    {
      id: t4,
      type: "sale",
      status: "in_transit",
      listing_id: MOCK_IDS.listingBeras,
      supplier_id: dedi,
      buyer_id: me,
      quantity: 5,
      unit_price: 24000,
      total_amount: 120000,
      service_fee: fee(120000),
      escrow_state: "held",
      current_agreement_id: a4,
    },
    52,
  );
  event(t4, null, "negotiating", me, 52);
  event(t4, "negotiating", "agreement_pending", dedi, 48);
  event(t4, "agreement_pending", "agreement_signed", me, 46);
  event(t4, "agreement_signed", "awaiting_payment", null, 46);
  event(
    t4,
    "awaiting_payment",
    "paid_in_escrow",
    null,
    45,
    "Pembayaran transfer bank diterima",
  );
  event(t4, "paid_in_escrow", "preparing", dedi, 4);
  event(t4, "preparing", "in_transit", dedi, 0.6);
  agreement(
    {
      id: a4,
      transaction_id: t4,
      version: 1,
      state: "locked",
      terms: saleTerms("Beras merah organik", 5, "kg", 24000),
      delivery_method: "seller_delivery",
      scheduled_at: ago(0.5),
      created_by: dedi,
      locked_at: ago(46),
    },
    48,
  );
  signature(a4, dedi, 47.5);
  signature(a4, me, 46);
  payment(p4, t4, 120000, 45);
  ledger(t4, "hold", 120000, 45, `Dana ditahan dari pembayaran TNR-${p4.slice(-6)}`, p4);
  delivery(
    {
      id: d4,
      transaction_id: t4,
      direction: "supplier_to_buyer",
      method: "seller_delivery",
      status: "in_transit",
      distance_m: 6400,
      scheduled_at: ago(0.5),
      eta_at: ahead(0.8),
    },
    46,
  );
  deliveryEvent(
    d4,
    "preparing",
    dedi,
    4,
    "Beras dikemas dalam karung plastik 5 kg, dilapis kantong.",
  );
  deliveryEvent(
    d4,
    "in_transit",
    dedi,
    0.6,
    "Berangkat naik motor lewat Jl. AH Nasution.",
    { fraction: 0, accuracyM: 25 },
  );
  // Satu laporan lokasi di tengah jalan — tanpa mengubah tahap (LOG-10).
  deliveryEvent(
    d4,
    "in_transit",
    dedi,
    0.25,
    "Sedikit tertahan di lampu merah Cicadas.",
    {
      fraction: 0.45,
      accuracyM: 40,
      kind: "location",
    },
  );
  weather(
    uid(1204),
    d4,
    forecastJson(
      {
        condition: "Hujan ringan",
        rainProbability: 0.55,
        temperatureC: 24,
        humidity: 84,
        windKph: 9,
      },
      {
        condition: "Berawan",
        rainProbability: 0.35,
        temperatureC: 26,
        humidity: 78,
        windKph: 7,
      },
    ),
    4,
  );
  advice(
    {
      id: uid(1304),
      delivery_id: d4,
      severity: "caution",
      summary:
        "Peluang hujan ringan di titik asal sekitar 55 persen pada jam pengantaran. Beras perlu dijaga tetap kering.",
      tips: [
        {
          action:
            "Lapisi karung beras dengan kantong plastik besar dan ikat rapat ujungnya.",
          reason: "Beras yang lembap cepat berjamur dan berbau apak.",
        },
        {
          action: "Bawa jas hujan atau terpal kecil untuk menutup muatan di motor.",
          reason: "Hujan ringan diperkirakan di sekitar Ujungberung.",
        },
      ],
      weather_snapshot_id: uid(1204),
      shown_at: ago(3.9),
    },
    4,
  );
  const th4 = uid(504);
  thread(th4, MOCK_IDS.listingBeras, dedi, me, t4, 52, { supplier: 0.5, buyer: 1 });
  message(th4, null, 52, `${meName} memulai pembelian 5 kg Beras merah organik.`);
  message(th4, me, 51, "Pak Dedi, berasnya panen tahun ini?");
  message(th4, dedi, 50, "Panen bulan lalu, Bu. Sudah dijemur dan disosoh sekali.");
  message(th4, dedi, 48, null, { kind: "agreement", agreement_id: a4 });
  message(th4, null, 46, "Kesepakatan versi 1 disetujui kedua pihak.");
  message(th4, null, 45, "Pembayaran diterima dan ditahan Tanera.");
  message(th4, null, 0.6, "Status pengantaran: Dalam Perjalanan.");
  message(th4, dedi, 0.55, "Sudah jalan Bu, kira-kira 40 menit lagi sampai.");

  /* --- T5: Anda membeli, ambil sendiri, sudah siap diambil --------------- */

  const t5 = uid(305);
  const a5 = uid(405);
  const d5 = uid(705);
  const p5 = uid(805);
  transaction(
    {
      id: t5,
      type: "sale",
      status: "arrived",
      listing_id: MOCK_IDS.listingSelada,
      supplier_id: maya,
      buyer_id: me,
      quantity: 4,
      unit_price: 7000,
      total_amount: 28000,
      service_fee: fee(28000),
      escrow_state: "held",
      current_agreement_id: a5,
    },
    70,
  );
  event(t5, null, "negotiating", me, 70);
  event(t5, "negotiating", "agreement_pending", me, 66);
  event(t5, "agreement_pending", "agreement_signed", maya, 64);
  event(t5, "agreement_signed", "awaiting_payment", null, 64);
  event(t5, "awaiting_payment", "paid_in_escrow", null, 62);
  event(t5, "paid_in_escrow", "preparing", maya, 24);
  event(t5, "preparing", "arrived", maya, 20, "Siap diambil");
  agreement(
    {
      id: a5,
      transaction_id: t5,
      version: 1,
      state: "locked",
      terms: saleTerms("Selada romaine", 4, "ikat", 7000),
      delivery_method: "buyer_pickup",
      scheduled_at: ago(18),
      note: "Diambil di teras depan rumah, sebelum jam 5 sore.",
      created_by: me,
      locked_at: ago(64),
    },
    66,
  );
  signature(a5, me, 65.5);
  signature(a5, maya, 64);
  payment(p5, t5, 28000, 62);
  ledger(t5, "hold", 28000, 62, `Dana ditahan dari pembayaran TNR-${p5.slice(-6)}`, p5);
  delivery(
    {
      id: d5,
      transaction_id: t5,
      direction: "supplier_to_buyer",
      method: "buyer_pickup",
      status: "arrived",
      distance_m: 2100,
      scheduled_at: ago(18),
    },
    64,
  );
  deliveryEvent(
    d5,
    "preparing",
    maya,
    24,
    "Selada dipanen pagi ini, disimpan di wadah dingin.",
  );
  deliveryEvent(
    d5,
    "arrived",
    maya,
    20,
    "Siap diambil di teras depan, dibungkus kertas koran basah.",
  );
  weather(
    uid(1205),
    d5,
    forecastJson(
      {
        condition: "Cerah",
        rainProbability: 0.05,
        temperatureC: 31,
        humidity: 60,
        windKph: 6,
      },
      {
        condition: "Cerah",
        rainProbability: 0.05,
        temperatureC: 31,
        humidity: 58,
        windKph: 6,
      },
    ),
    24,
  );
  advice(
    {
      id: uid(1305),
      delivery_id: d5,
      severity: "caution",
      summary:
        "Siang hari diperkirakan cerah dan cukup panas, sekitar 31 derajat. Selada mudah layu bila terlalu lama di bawah matahari.",
      tips: [
        {
          action: "Ambil selada sebelum jam 10 pagi atau setelah jam 4 sore.",
          reason: "Suhu siang di atas 30 derajat mempercepat layu.",
        },
        {
          action:
            "Bawa tas kain dan bungkus selada dengan kain lembap selama perjalanan.",
          reason: "Kelembapan menjaga daun tetap renyah.",
        },
        {
          action: "Simpan di lemari es dalam wadah tertutup begitu sampai di rumah.",
          reason: "Selada romaine tahan 5 sampai 7 hari bila disimpan dingin.",
        },
      ],
      weather_snapshot_id: uid(1205),
      shown_at: ago(19),
    },
    24,
  );
  const th5 = uid(505);
  thread(th5, MOCK_IDS.listingSelada, maya, me, t5, 70, { supplier: 19, buyer: 21 });
  message(th5, null, 70, `${meName} memulai pembelian 4 ikat Selada romaine.`);
  message(th5, me, 69, "Mbak Maya, seladanya saya ambil sendiri ya, rumah saya dekat.");
  message(th5, maya, 68, "Siap, kabari saja kapan datang.");
  message(th5, me, 66, null, { kind: "agreement", agreement_id: a5 });
  message(th5, null, 64, "Kesepakatan versi 1 disetujui kedua pihak.");
  message(th5, null, 20, "Status pengantaran: Tiba. Barang siap diambil.");
  message(
    th5,
    maya,
    20,
    "Seladanya sudah saya taruh di teras ya, dibungkus koran basah.",
  );

  /* --- T6: Anda membeli, selesai, belum diulas -------------------------- */

  const t6 = uid(306);
  const a6 = uid(406);
  const d6 = uid(706);
  const p6 = uid(806);
  transaction(
    {
      id: t6,
      type: "sale",
      status: "completed",
      listing_id: MOCK_IDS.listingJahe,
      supplier_id: dedi,
      buyer_id: me,
      quantity: 3,
      unit_price: 30000,
      total_amount: 90000,
      service_fee: fee(90000),
      escrow_state: "released",
      current_agreement_id: a6,
      completed_at: ago(40),
    },
    140,
  );
  event(t6, null, "negotiating", me, 140);
  event(t6, "negotiating", "agreement_pending", me, 136);
  event(t6, "agreement_pending", "agreement_signed", dedi, 132);
  event(t6, "agreement_signed", "awaiting_payment", null, 132);
  event(t6, "awaiting_payment", "paid_in_escrow", null, 130);
  event(t6, "paid_in_escrow", "preparing", dedi, 60);
  event(t6, "preparing", "in_transit", dedi, 50);
  event(t6, "in_transit", "arrived", dedi, 48);
  event(t6, "arrived", "received", me, 40);
  event(t6, "received", "completed", null, 40);
  agreement(
    {
      id: a6,
      transaction_id: t6,
      version: 1,
      state: "locked",
      terms: saleTerms("Jahe merah", 3, "kg", 30000),
      delivery_method: "seller_delivery",
      scheduled_at: ago(50),
      created_by: me,
      locked_at: ago(132),
    },
    136,
  );
  signature(a6, me, 135);
  signature(a6, dedi, 132);
  payment(p6, t6, 90000, 130);
  ledger(t6, "hold", 90000, 130, `Dana ditahan dari pembayaran TNR-${p6.slice(-6)}`, p6);
  ledger(t6, "fee", fee(90000), 40, "Biaya layanan Tanera");
  ledger(
    t6,
    "release",
    90000 - fee(90000),
    40,
    "Semua pihak mengonfirmasi penerimaan barang",
  );
  delivery(
    {
      id: d6,
      transaction_id: t6,
      direction: "supplier_to_buyer",
      method: "seller_delivery",
      status: "received",
      distance_m: 6400,
      scheduled_at: ago(50),
      received_at: ago(40),
    },
    132,
  );
  deliveryEvent(d6, "preparing", dedi, 60);
  deliveryEvent(d6, "in_transit", dedi, 50);
  deliveryEvent(d6, "arrived", dedi, 48);
  deliveryEvent(d6, "received", me, 40, "Penerimaan dikonfirmasi penerima");
  advice(
    {
      id: uid(1306),
      delivery_id: d6,
      severity: "none",
      summary:
        "Cuaca cerah sepanjang jalur pengantaran. Jahe cukup tahan perjalanan singkat.",
      tips: [
        {
          action: "Masukkan jahe ke kantong kertas atau kain agar tidak berkeringat.",
          reason: "Plastik tertutup membuat kulit jahe lembap.",
        },
      ],
      shown_at: ago(59),
    },
    60,
  );
  const th6 = uid(506);
  thread(th6, MOCK_IDS.listingJahe, dedi, me, t6, 140, { supplier: 39, buyer: 39 });
  message(th6, null, 140, `${meName} memulai pembelian 3 kg Jahe merah.`);
  message(th6, me, 139, "Pak, jahe merahnya untuk wedang, bisa 3 kg?");
  message(th6, me, 136, null, { kind: "agreement", agreement_id: a6 });
  message(
    th6,
    null,
    40,
    "Penerimaan dikonfirmasi. Dana diteruskan ke penjual dan transaksi selesai.",
  );
  message(th6, dedi, 39.5, "Terima kasih Bu, semoga cocok jahenya.");

  /* --- T7: barter, penawar = Anda, menunggu ACC Anda, ada penyeimbang ---- */

  const t7 = uid(307);
  const a7v1 = uid(407);
  const a7v2 = uid(417);
  const o7 = uid(1007);
  transaction(
    {
      id: t7,
      type: "barter",
      status: "agreement_pending",
      listing_id: MOCK_IDS.listingLabu,
      supplier_id: bayu,
      buyer_id: me,
      quantity: 6,
      total_amount: 4000,
      service_fee: 0,
      current_agreement_id: a7v2,
    },
    20,
  );
  event(t7, null, "negotiating", me, 20, "Penawaran barter dikirim");
  event(t7, "negotiating", "agreement_pending", me, 18);
  event(
    t7,
    "agreement_pending",
    "agreement_pending",
    bayu,
    2,
    "Kesepakatan direvisi ke versi 2",
  );
  db.barter_offers.push({
    id: o7,
    transaction_id: t7,
    requested_quantity: 6,
    requested_value_total: 24000,
    offered_value_total: 20000,
    gap_amount: 4000,
    gap_percent: 16.67,
    verdict: "favors_buyer",
    recommendation_kind: "balance_payment",
    recommendation: {
      explanation:
        "Nilai acuan 6 buah labu siam sekitar Rp 24.000, sedangkan 5 ikat daun bawang sekitar Rp 20.000. Selisihnya Rp 4.000 atau sekitar 17 persen, sehingga pertukaran ini cenderung menguntungkan penawar.",
      recommendation: {
        kind: "balance_payment",
        amount: 4000,
        payer: "buyer",
        reason:
          "Uang penyeimbang Rp 4.000 dari penawar menutup selisih tanpa mengubah barang.",
      },
      pairingNote:
        "Daun bawang lebih cepat layu dibanding labu siam. Sebaiknya pertukaran dilakukan di hari yang sama.",
    },
    balance_payment_amount: 4000,
    balance_payer_id: me,
    warning_acknowledged: false,
    arbiter_model: "mock",
    arbiter_raw: null,
    created_at: ago(20),
    updated_at: ago(2),
  });
  db.barter_offer_items.push({
    id: uid(1107),
    offer_id: o7,
    inventory_item_id: uid(904),
    item_name_snapshot: "Daun bawang",
    unit_snapshot: "ikat",
    quantity: 5,
    reference_value_per_unit_snapshot: 4000,
    created_at: ago(20),
  });
  agreement(
    {
      id: a7v1,
      transaction_id: t7,
      version: 1,
      state: "superseded",
      terms: barterTerms(
        [{ name: "Labu siam", quantity: 6, unit: "buah", value: 24000 }],
        [{ name: "Daun bawang", quantity: 5, unit: "ikat", value: 20000 }],
        null,
      ),
      delivery_method: "seller_delivery",
      scheduled_at: ahead(26),
      created_by: me,
      superseded_by: a7v2,
    },
    18,
  );
  agreement(
    {
      id: a7v2,
      transaction_id: t7,
      version: 2,
      state: "pending_signatures",
      terms: barterTerms(
        [{ name: "Labu siam", quantity: 6, unit: "buah", value: 24000 }],
        [{ name: "Daun bawang", quantity: 5, unit: "ikat", value: 20000 }],
        { amount: 4000, payerId: me },
      ),
      delivery_method: "seller_delivery",
      scheduled_at: ahead(26),
      note: "Saling antar di pos ronda RW 04 pukul 7 pagi.",
      created_by: bayu,
    },
    2,
  );
  signature(a7v2, bayu, 1.9);
  const th7 = uid(507);
  thread(th7, MOCK_IDS.listingLabu, bayu, me, t7, 20, { supplier: 1.8, buyer: 10 });
  message(
    th7,
    null,
    20,
    `${meName} mengajukan barter: 5 ikat Daun bawang untuk 6 buah Labu siam.`,
  );
  message(th7, me, 19.8, "Pak Bayu, saya tukar daun bawang ya, baru panen.");
  message(th7, me, 18, null, { kind: "agreement", agreement_id: a7v1 });
  message(
    th7,
    bayu,
    3,
    "Boleh Bu, tapi kata penilaian ada selisih 4 ribu. Ditambah uang penyeimbang ya?",
  );
  message(
    th7,
    null,
    2,
    "Bayu Pratama mengubah kesepakatan menjadi versi 2. Persetujuan versi 1 dibatalkan.",
  );
  message(th7, bayu, 2, null, { kind: "agreement", agreement_id: a7v2 });
  message(th7, null, 1.9, "Bayu Pratama menyetujui kesepakatan versi 2.");

  /* --- T8: barter, Anda pemilik barang, dua arah pengantaran ------------- */

  const t8 = uid(308);
  const a8 = uid(408);
  const o8 = uid(1008);
  const d8out = uid(708);
  const d8in = uid(718);
  transaction(
    {
      id: t8,
      type: "barter",
      status: "preparing",
      listing_id: MOCK_IDS.listingKangkung,
      supplier_id: me,
      buyer_id: maya,
      quantity: 4,
      total_amount: 0,
      service_fee: 0,
      current_agreement_id: a8,
    },
    28,
  );
  event(t8, null, "negotiating", maya, 28, "Penawaran barter dikirim");
  event(t8, "negotiating", "agreement_pending", maya, 26);
  event(t8, "agreement_pending", "agreement_signed", me, 1);
  event(t8, "agreement_signed", "preparing", null, 1, "Barter tanpa uang penyeimbang");
  db.barter_offers.push({
    id: o8,
    transaction_id: t8,
    requested_quantity: 4,
    requested_value_total: 22000,
    offered_value_total: 21000,
    gap_amount: 1000,
    gap_percent: 4.55,
    verdict: "balanced",
    recommendation_kind: "none",
    recommendation: {
      explanation:
        "Nilai acuan kedua sisi hampir sama: kangkung sekitar Rp 22.000 dan selada sekitar Rp 21.000. Selisihnya di bawah 10 persen sehingga pertukaran ini seimbang.",
      recommendation: { kind: "none", reason: "Selisih nilai masih dalam batas wajar." },
      pairingNote: null,
    },
    balance_payment_amount: 0,
    balance_payer_id: null,
    warning_acknowledged: false,
    arbiter_model: "mock",
    arbiter_raw: null,
    created_at: ago(28),
    updated_at: ago(28),
  });
  db.barter_offer_items.push({
    id: uid(1108),
    offer_id: o8,
    inventory_item_id: null,
    item_name_snapshot: "Selada romaine",
    unit_snapshot: "ikat",
    quantity: 3,
    reference_value_per_unit_snapshot: 7000,
    created_at: ago(28),
  });
  agreement(
    {
      id: a8,
      transaction_id: t8,
      version: 1,
      state: "locked",
      terms: barterTerms(
        [{ name: "Kangkung hidroponik", quantity: 4, unit: "ikat", value: 22000 }],
        [{ name: "Selada romaine", quantity: 3, unit: "ikat", value: 21000 }],
        null,
      ),
      delivery_method: "seller_delivery",
      scheduled_at: ahead(3),
      note: "Masing-masing mengantar ke rumah mitra.",
      created_by: maya,
      locked_at: ago(1),
    },
    26,
  );
  signature(a8, maya, 25);
  signature(a8, me, 1);
  delivery(
    {
      id: d8out,
      transaction_id: t8,
      direction: "supplier_to_buyer",
      method: "seller_delivery",
      status: "preparing",
      distance_m: 1800,
      scheduled_at: ahead(3),
    },
    1,
  );
  delivery(
    {
      id: d8in,
      transaction_id: t8,
      direction: "buyer_to_supplier",
      method: "seller_delivery",
      status: "in_transit",
      distance_m: 1800,
      scheduled_at: ahead(3),
      eta_at: ahead(0.4),
    },
    1,
  );
  deliveryEvent(
    d8out,
    "preparing",
    null,
    1,
    "Dimulai otomatis: barter tanpa uang penyeimbang.",
  );
  deliveryEvent(
    d8in,
    "preparing",
    null,
    1,
    "Dimulai otomatis: barter tanpa uang penyeimbang.",
  );
  deliveryEvent(d8in, "in_transit", maya, 0.3, "Saya antar sekarang naik sepeda.");
  // Saran tanpa data cuaca — LOG-06, severity wajib `none`.
  advice(
    {
      id: uid(1308),
      delivery_id: d8out,
      severity: "none",
      summary:
        "Kangkung adalah sayur berdaun yang cepat layu. Jarak pengantaran dekat, jadi cukup jaga tetap lembap dan teduh.",
      tips: [
        {
          action:
            "Ikat kangkung per porsi lalu bungkus pangkalnya dengan kertas koran yang dibasahi.",
          reason: "Pangkal yang lembap menjaga daun tetap segar.",
        },
        {
          action: "Masukkan ke kantong plastik dengan beberapa lubang udara kecil.",
          reason: "Mencegah daun berkeringat dan membusuk.",
        },
      ],
    },
    1,
  );
  const th8 = uid(508);
  thread(th8, MOCK_IDS.listingKangkung, me, maya, t8, 28, { supplier: 2, buyer: 0.3 });
  message(
    th8,
    null,
    28,
    "Maya Lestari mengajukan barter: 3 ikat Selada romaine untuk 4 ikat Kangkung hidroponik.",
  );
  message(
    th8,
    maya,
    27.9,
    "Kak, mau tukar selada dengan kangkung? Kebetulan selada saya lagi banyak.",
  );
  message(th8, me, 27, "Boleh Mbak, nilainya juga sudah seimbang kata penilaian.");
  message(th8, maya, 26, null, { kind: "agreement", agreement_id: a8 });
  message(
    th8,
    null,
    1,
    "Kesepakatan versi 1 disetujui kedua pihak. Barter tanpa uang penyeimbang langsung masuk tahap Diproses.",
  );
  message(th8, maya, 0.3, "Selada saya antar sekarang ya Kak.");

  /* --- T9: dibatalkan sebelum kesepakatan -------------------------------- */

  const t9 = uid(309);
  transaction(
    {
      id: t9,
      type: "sale",
      status: "cancelled",
      listing_id: MOCK_IDS.listingPisang,
      supplier_id: rizky,
      buyer_id: me,
      quantity: 12,
      unit_price: 1500,
      total_amount: 18000,
      cancelled_by: rizky,
      cancel_reason:
        "Stok pisang sudah habis dipesan tetangga sebelum kesepakatan dibuat.",
    },
    90,
  );
  event(t9, null, "negotiating", me, 90);
  event(t9, "negotiating", "cancelled", rizky, 86, "Stok habis");
  const th9 = uid(509);
  thread(th9, MOCK_IDS.listingPisang, rizky, me, t9, 90, { supplier: 85, buyer: 85 });
  message(th9, null, 90, `${meName} memulai pembelian 12 buah Pisang kepok.`);
  message(th9, rizky, 86, "Maaf Bu, pisangnya ternyata sudah habis. Saya batalkan ya.");
  message(th9, null, 86, "Rizky Ramadhan membatalkan transaksi.");

  /* --- T10: Anda menjual, selesai, ulasan diterima ----------------------- */

  const t10 = uid(310);
  const a10 = uid(410);
  const d10 = uid(710);
  const p10 = uid(810);
  transaction(
    {
      id: t10,
      type: "sale",
      status: "completed",
      listing_id: MOCK_IDS.listingTelur,
      supplier_id: me,
      buyer_id: rizky,
      quantity: 30,
      unit_price: 2500,
      total_amount: 75000,
      service_fee: fee(75000),
      escrow_state: "released",
      current_agreement_id: a10,
      completed_at: ago(200),
    },
    260,
  );
  event(t10, null, "negotiating", rizky, 260);
  event(t10, "negotiating", "agreement_pending", me, 256);
  event(t10, "agreement_pending", "agreement_signed", rizky, 255);
  event(t10, "agreement_signed", "awaiting_payment", null, 255);
  event(t10, "awaiting_payment", "paid_in_escrow", null, 254);
  event(t10, "paid_in_escrow", "preparing", me, 230);
  event(t10, "preparing", "in_transit", me, 226);
  event(t10, "in_transit", "arrived", me, 225);
  event(t10, "arrived", "received", rizky, 200);
  event(t10, "received", "completed", null, 200);
  agreement(
    {
      id: a10,
      transaction_id: t10,
      version: 1,
      state: "locked",
      terms: saleTerms("Telur ayam kampung", 30, "butir", 2500),
      delivery_method: "seller_delivery",
      scheduled_at: ago(226),
      created_by: me,
      locked_at: ago(255),
    },
    256,
  );
  signature(a10, me, 256);
  signature(a10, rizky, 255);
  payment(p10, t10, 75000, 254);
  ledger(
    t10,
    "hold",
    75000,
    254,
    `Dana ditahan dari pembayaran TNR-${p10.slice(-6)}`,
    p10,
  );
  ledger(t10, "fee", fee(75000), 200, "Biaya layanan Tanera");
  ledger(
    t10,
    "release",
    75000 - fee(75000),
    200,
    "Semua pihak mengonfirmasi penerimaan barang",
  );
  delivery(
    {
      id: d10,
      transaction_id: t10,
      direction: "supplier_to_buyer",
      method: "seller_delivery",
      status: "received",
      distance_m: 3200,
      received_at: ago(200),
    },
    255,
  );
  deliveryEvent(
    d10,
    "preparing",
    me,
    230,
    "Telur disusun di tray, diberi serutan kertas.",
  );
  deliveryEvent(d10, "in_transit", me, 226);
  deliveryEvent(d10, "arrived", me, 225);
  deliveryEvent(d10, "received", rizky, 200, "Penerimaan dikonfirmasi penerima");
  db.reviews.push({
    id: uid(1410),
    transaction_id: t10,
    reviewer_id: rizky,
    reviewee_id: me,
    honesty_rating: 5,
    quality_rating: 4,
    body: "Telurnya bersih dan dikemas rapi, satu retak sedikit tapi sudah dikabari sebelumnya.",
    ai_advice_helpful: true,
    created_at: ago(198),
  });
  const th10 = uid(510);
  thread(th10, MOCK_IDS.listingTelur, me, rizky, t10, 260, { supplier: 197, buyer: 198 });
  message(
    th10,
    null,
    260,
    "Rizky Ramadhan memulai pembelian 30 butir Telur ayam kampung.",
  );
  message(th10, rizky, 259, "Telurnya 30 butir untuk hajatan ya Kak.");
  message(th10, me, 256, null, { kind: "agreement", agreement_id: a10 });
  message(
    th10,
    null,
    200,
    "Penerimaan dikonfirmasi. Dana diteruskan ke penjual dan transaksi selesai.",
  );

  for (const row of db.deliveries) fillDeliveryPoints(db, row);

  return db;
}

/* --- Pembentuk baris ------------------------------------------------------ */

function profile(
  id: string,
  username: string,
  fullName: string,
  area: string,
  trust: number,
  completed: number,
  phone: string,
): MockProfile {
  return {
    id,
    username,
    full_name: fullName,
    avatar_url: null,
    area_label: area,
    trust_score: trust,
    completed_transactions: completed,
    phone,
  };
}

function listing(
  id: string,
  supplierId: string,
  title: string,
  categoryId: string,
  unit: MockListing["unit"],
  quantity: number,
  tradeMode: MockListing["trade_mode"],
  price: number | null,
  barterValue: number | null,
  area: string,
): MockListing {
  return {
    id,
    supplier_id: supplierId,
    title,
    category_id: categoryId,
    unit,
    quantity_available: quantity,
    quantity_reserved: 0,
    trade_mode: tradeMode,
    price_per_unit: price,
    barter_reference_value: barterValue,
    status: quantity > 0 ? "active" : "sold_out",
    area_label: area,
    harvest_date: ago(30).slice(0, 10),
    image_path: null,
  };
}

function reserve(listings: MockListing[], id: string, quantity: number) {
  const row = listings.find((l) => l.id === id);
  if (row) row.quantity_reserved += quantity;
}

function inventory(
  id: string,
  ownerId: string,
  name: string,
  categoryId: string,
  unit: Tables<"inventory_items">["unit"],
  quantity: number,
  referenceValue: number,
  linkedListingId: string | null,
): Tables<"inventory_items"> {
  return {
    id,
    owner_id: ownerId,
    name,
    category_id: categoryId,
    unit,
    quantity,
    reference_value_per_unit: referenceValue,
    linked_listing_id: linkedListingId,
    image_path: null,
    note: null,
    created_at: ago(400),
    updated_at: ago(400),
  };
}

/** `terms` jual-beli — SPEC.md §8.2, ditambah `itemName` sebagai salinan judul. */
export function saleTerms(
  itemName: string,
  quantity: number,
  unit: string,
  unitPrice: number,
): Json {
  const totalAmount = quantity * unitPrice;
  return {
    itemName,
    quantity,
    unit,
    unitPrice,
    totalAmount,
    serviceFee: fee(totalAmount),
  };
}

type TermsItem = { name: string; quantity: number; unit: string; value: number };

export function barterTerms(
  supplierSide: TermsItem[],
  buyerSide: TermsItem[],
  balancePayment: { amount: number; payerId: string } | null,
): Json {
  return { supplierSide, buyerSide, balancePayment };
}

type ForecastPoint = {
  condition: string;
  rainProbability: number;
  temperatureC: number;
  humidity: number;
  windKph: number;
};

export function forecastJson(origin: ForecastPoint, destination: ForecastPoint): Json {
  return { origin, destination };
}
