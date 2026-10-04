import type { AppRole } from "@/types/domain";

export type UserProfileDetail = {
  id: string;
  username: string;
  fullName: string;
  avatarUrl: string | null;
  bio: string | null;
  phone: string | null;
  areaLabel: string | null;
  role: AppRole;
  trustScore: number;
  searchRadiusM: number;
  interestedCategories: string[];
  createdAt: string;
  email: string | null;
  emailVerified: boolean;
};

export type UserLocationDetail = {
  lat: number;
  lng: number;
  addressDetail: string;
  areaLabel: string | null;
  radiusKm: number;
};
