import { API_BASE_URL } from "./api-config";

export interface AdminCommission {
  id: string;
  orderId: string;
  accountId: string;
  platform: "MEMBER" | "FRANCHISE";
  sourceType: string;
  commissionBase: string;
  percentage: string;
  amount: string;
  status: "PENDING" | "APPROVED" | "PAID";
  reviewCompletedAt: string | null;
  createdAt: string;
  updatedAt: string;

  account: {
    id: string;
    platform: "MEMBER" | "FRANCHISE";
    person: {
      fullName: string;
      email: string;
    };
  };

  order: {
    id: string;
    orderNumber: string;
    status:
      | "PENDING"
      | "CONFIRMED"
      | "PROCESSING"
      | "SHIPPING"
      | "DELIVERED"
      | "CANCELLED"
      | "RETURNED";
    paymentStatus:
      | "UNPAID"
      | "PENDING"
      | "PAID"
      | "FAILED"
      | "REFUNDED";
    paymentMethod:
      | "COD"
      | "BANK_TRANSFER"
      | "WALLET"
      | "ONLINE";
    totalAmount: string;
    commissionEligibleAt: string | null;
    commissionReviewUntil: string | null;
    returnRequest: {
      status: "PENDING" | "APPROVED" | "REJECTED" | "REFUNDED";
    } | null;
  };

  rule: {
    id: string;
    name: string;
    percentage: string;
    thresholdAmount: string;
  } | null;
}

async function getErrorMessage(
  response: Response,
  fallback: string,
) {
  try {
    const data = await response.json();

    if (typeof data.error === "string") {
      return data.error;
    }
  } catch {
    // Ignore invalid JSON response.
  }

  return fallback;
}

export async function getAdminCommissions(
  accessToken: string,
): Promise<AdminCommission[]> {
  const response = await fetch(
    `${API_BASE_URL}/admin/commissions`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (!response.ok) {
    throw new Error(
      await getErrorMessage(
        response,
        "ADMIN_COMMISSION_LIST_FAILED",
      ),
    );
  }

  const data = await response.json();

  return data.data;
}

export async function getAdminCommissionById(
  accessToken: string,
  commissionId: string,
): Promise<AdminCommission> {
  const response = await fetch(
    `${API_BASE_URL}/admin/commissions/${encodeURIComponent(commissionId)}`,
    {
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!response.ok) {
    throw new Error(await getErrorMessage(response, "ADMIN_COMMISSION_DETAIL_FAILED"));
  }
  const data = await response.json();
  return data.data;
}


async function runAdminCommissionAction(
  accessToken: string,
  commissionId: string,
  action: "approve" | "pay",
): Promise<AdminCommission> {
  const response = await fetch(
    `${API_BASE_URL}/admin/commissions/${encodeURIComponent(commissionId)}/${action}`,
    {
      method: "PATCH",
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  if (!response.ok) {
    throw new Error(await getErrorMessage(response, `COMMISSION_${action.toUpperCase()}_FAILED`));
  }
  const data = await response.json();
  return data.data;
}

export async function approveAdminCommission(accessToken: string, commissionId: string) {
  return runAdminCommissionAction(accessToken, commissionId, "approve");
}

export async function payAdminCommission(accessToken: string, commissionId: string) {
  return runAdminCommissionAction(accessToken, commissionId, "pay");
}
