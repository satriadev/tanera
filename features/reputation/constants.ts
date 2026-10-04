import type { BadgeCode } from "@/types/domain";

export type BadgeMeta = {
  code: BadgeCode;
  name: string;
  description: string;
  criteriaLabel: string;
};

export const ALL_BADGES: readonly BadgeMeta[] = [
  {
    code: "new_resident",
    name: "Warga Baru",
    description: "Pengguna yang baru bergabung dan belum menyelesaikan transaksi.",
    criteriaLabel: "0 transaksi selesai",
  },
  {
    code: "trusted_neighbor",
    name: "Tetangga Terpercaya",
    description:
      "Menunjukkan rekam jejak transaksi yang aman dan tepercaya di lingkungan.",
    criteriaLabel: "Trust Score ≥ 75 dan ≥ 5 transaksi selesai",
  },
  {
    code: "community_pillar",
    name: "Pilar Komunitas",
    description:
      "Warga teladan dengan reputasi tinggi dan kontribusi besar dalam transaksi.",
    criteriaLabel: "Trust Score ≥ 88 dan ≥ 20 transaksi selesai",
  },
  {
    code: "knowledge_keeper",
    name: "Penjaga Ilmu",
    description:
      "Warga yang aktif membagikan ilmu bertani dan menjawab pertanyaan di forum.",
    criteriaLabel: "≥ 15 jawaban forum diterima sebagai solusi",
  },
  {
    code: "fair_barter_partner",
    name: "Mitra Barter Adil",
    description:
      "Menyelesaikan pertukaran hasil panen dengan adil dan memuaskan kedua pihak.",
    criteriaLabel: "≥ 10 transaksi barter selesai",
  },
] as const;
