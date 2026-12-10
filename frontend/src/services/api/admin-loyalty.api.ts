import { getAccessToken } from "../../utils/auth";
import { API_BASE_URL } from "./api-config";
export interface AdminLoyaltyMember {
  id: string; accountId: string; balance: number; lifetimeEarned: number; lifetimeSpent: number;
  account: { email: string | null; phone: string | null; person: { fullName: string } };
}
export interface AdminLoyaltyOverview {
  summary: { outstandingPoints: number; lifetimeIssued: number; lifetimeSpent: number };
  members: AdminLoyaltyMember[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}
async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const token = getAccessToken("ADMIN");
  if (!token) throw new Error("AUTHORIZATION_REQUIRED");
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method, headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error ?? "LOYALTY_ADMIN_REQUEST_FAILED");
  return result.data as T;
}
export const getAdminLoyalty = (page = 1, search = "") =>
  request<AdminLoyaltyOverview>(`/admin/loyalty?page=${page}&limit=20&search=${encodeURIComponent(search)}`);
export const getAdminLoyaltyMember = (accountId: string) =>
  request<{ balance: number; lifetimeEarned: number; lifetimeSpent: number; transactions: Array<{ id: string; type: string; pointsDelta: number; balanceAfter: number; description: string | null; createdAt: string }> }>(`/admin/loyalty/${encodeURIComponent(accountId)}`);
export const adjustAdminLoyaltyPoints = (accountId: string, delta: number, reason: string) =>
  request(`/admin/loyalty/${encodeURIComponent(accountId)}/adjust`, "POST", { delta, reason });
