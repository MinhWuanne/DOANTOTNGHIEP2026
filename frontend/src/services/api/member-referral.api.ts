import { getAccessToken } from "../../utils/auth";
import { API_BASE_URL } from "./api-config";

export interface ReferredMember {
  accountId: string;
  fullName: string;
  status: string;
  joinedAt: string;
  referredAt: string;
  orderCount: number;
  paidOrderCount: number;
  paidRevenue: number;
  latestOrderAt: string | null;
}

export interface MemberReferralDashboard {
  summary: {
    totalMembers: number;
    activeMembers: number;
    totalOrders: number;
    paidOrders: number;
    paidRevenue: number;
  };
  members: ReferredMember[];
}

export async function getMemberReferralDashboard(): Promise<MemberReferralDashboard> {
  const token = getAccessToken("MEMBER");
  if (!token) throw new Error("AUTHORIZATION_REQUIRED");

  const response = await fetch(`${API_BASE_URL}/referrals/me/dashboard`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await response.json();

  if (!response.ok || !result.success) {
    throw new Error(result.error ?? "REFERRAL_DASHBOARD_LOAD_FAILED");
  }

  return result.data as MemberReferralDashboard;
}
