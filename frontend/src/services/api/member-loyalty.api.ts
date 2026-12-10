import { getAccessToken } from "../../utils/auth";
import { API_BASE_URL } from "./api-config";

export interface LoyaltyTransaction {
  id: string;
  type: "EARN" | "REDEEM" | "EXPIRE" | "REFUND_REVERSAL" | "ADJUSTMENT";
  pointsDelta: number;
  balanceBefore: number;
  balanceAfter: number;
  description: string | null;
  expiresAt: string | null;
  createdAt: string;
}
export interface MemberLoyaltySummary {
  balance: number;
  lifetimeEarned: number;
  lifetimeSpent: number;
  expiringIn30Days: number;
  transactions: LoyaltyTransaction[];
  policy: {
    earnRate: number;
    spendAmountPerPoint: number;
    redemptionRate: number;
    redemptionValue: number;
    minimumRedemption: number;
    maximumOrderDiscountPercent: number;
    expiryMonths: number;
  };
}
export async function getMemberLoyalty(): Promise<MemberLoyaltySummary> {
  const token = getAccessToken("MEMBER");
  if (!token) throw new Error("AUTHORIZATION_REQUIRED");
  const response = await fetch(`${API_BASE_URL}/loyalty/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error ?? "LOYALTY_LOAD_FAILED");
  return result.data as MemberLoyaltySummary;
}
