import { getAccessToken } from "../../utils/auth";
import { API_BASE_URL } from "./api-config";

export interface MembershipTier {
  key: "SILVER" | "GOLD" | "PLATINUM" | "DIAMOND";
  label: string;
  minOrders: number;
  minSpend: number;
}

export interface MemberMembership {
  currentTier: "MEMBER" | MembershipTier["key"];
  currentTierLabel: string;
  previousQuarter: {
    label: string;
    orderCount: number;
    totalSpent: number;
    achievedTier: "MEMBER" | MembershipTier["key"];
  };
  currentQuarter: {
    label: string;
    startAt: string;
    endAt: string;
    orderCount: number;
    totalSpent: number;
    projectedTier: "MEMBER" | MembershipTier["key"];
    nextTier: MembershipTier | null;
    daysRemaining: number;
  };
  tiers: MembershipTier[];
}

export async function getMemberMembership(): Promise<MemberMembership> {
  const token = getAccessToken("MEMBER");
  if (!token) throw new Error("AUTHORIZATION_REQUIRED");

  const response = await fetch(`${API_BASE_URL}/membership/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  let result: { success: boolean; data: MemberMembership; error?: string };
  try {
    result = await response.json();
  } catch {
    throw new Error("INVALID_API_RESPONSE");
  }

  if (!response.ok || !result.success) {
    throw new Error(result.error ?? "MEMBERSHIP_REQUEST_FAILED");
  }
  return result.data;
}
