import type { FastifyReply, FastifyRequest } from "fastify";
import { AdminRole } from "../../generated/prisma/enums.js";

export const ADMIN_PERMISSION_GROUPS = {
  DASHBOARD: ["VIEW"],
  PRODUCTS: ["VIEW", "CREATE", "UPDATE", "DELETE"],
  INVENTORY: ["VIEW", "CREATE", "UPDATE", "APPROVE"],
  MEMBERS: ["VIEW", "CREATE", "UPDATE", "DELETE"],
  FRANCHISES: ["VIEW", "CREATE", "UPDATE", "DELETE"],
  ORDERS: ["VIEW", "UPDATE", "APPROVE"],
  PAYMENTS: ["VIEW", "APPROVE"],
  COMMISSIONS: ["VIEW", "APPROVE"],
  WALLETS: ["VIEW", "UPDATE", "APPROVE"],
  LOYALTY: ["VIEW", "UPDATE"],
  WITHDRAWALS: ["VIEW", "APPROVE"],
  RETURNS: ["VIEW", "UPDATE", "APPROVE"],
  SUPPORT: ["VIEW", "CREATE", "UPDATE", "APPROVE"],
} as const;

export type AdminPermission = `${keyof typeof ADMIN_PERMISSION_GROUPS}.${string}`;

export function getDefaultAdminPermissions(): string[] {
  return Object.entries(ADMIN_PERMISSION_GROUPS).flatMap(([group, actions]) =>
    actions.map((action) => `${group}.${action}`),
  );
}

function getPermissionForRequest(request: FastifyRequest): string | null {
  const pathname = request.url.split("?")[0].toLowerCase();
  const parts = pathname.split("/").filter(Boolean);
  const resource = parts[1] ?? "";
  const actionPart = parts.length ? parts[parts.length - 1] : "";
  const method = request.method.toUpperCase();

  const groupByResource: Record<string, string> = {
    dashboard: "DASHBOARD",
    "audit-logs": "DASHBOARD",
    products: "PRODUCTS",
    product: "PRODUCTS",
    categories: "PRODUCTS",
    "product-images": "PRODUCTS",
    "product-variants": "PRODUCTS",
    inventory: "INVENTORY",
    "inventory-receipts": "INVENTORY",
    "inventory-issues": "INVENTORY",
    members: "MEMBERS",
    "user-accounts": "MEMBERS",
    franchises: "FRANCHISES",
    "franchise-analytics": "FRANCHISES",
    "franchise-performance": "FRANCHISES",
    orders: "ORDERS",
    "order-processing": "ORDERS",
    payments: "PAYMENTS",
    "payment-instructions": "PAYMENTS",
    mockbank: "PAYMENTS",
    commissions: "COMMISSIONS",
    wallets: "WALLETS",
    loyalty: "LOYALTY",
    "financial-adjustments": "WALLETS",
    withdrawals: "WITHDRAWALS",
    returns: "RETURNS",
    "member-support": "SUPPORT",
    "franchise-support": "SUPPORT",
    complaints: "SUPPORT",
  };

  const group = groupByResource[resource];
  if (!group) return null;

  const approvalAction = [
    "approve", "reject", "complete", "confirm", "assign",
    "resolve", "lock", "unlock", "process", "cancel", "verify",
  ].includes(actionPart);

  let action = "VIEW";
  const approvalGroups = ["ORDERS", "PAYMENTS", "COMMISSIONS", "WITHDRAWALS", "RETURNS", "INVENTORY", "SUPPORT"];
  if (resource === "mockbank" && method === "PATCH") action = "APPROVE";
  else if (approvalAction && approvalGroups.includes(group)) action = "APPROVE";
  else if (method === "POST" && ["ORDERS", "PAYMENTS", "COMMISSIONS", "WITHDRAWALS", "RETURNS"].includes(group)) action = "APPROVE";
  else if (method === "POST") action = ["WALLETS", "LOYALTY"].includes(group) ? "UPDATE" : "CREATE";
  else if (method === "PATCH" || method === "PUT") action = "UPDATE";
  else if (method === "DELETE") action = "DELETE";

  return `${group}.${action}`;
}

export async function adminPermissionMiddleware(
  request: FastifyRequest,
  reply: FastifyReply,
) {
  if (!request.adminAuth) {
    return reply.code(401).send({ success: false, error: "ADMIN_AUTHORIZATION_REQUIRED" });
  }

  const pathname = request.url.split("?")[0];
  if (pathname === "/admin/me/permissions") return;
  if (request.adminAuth.role === AdminRole.SUPER_ADMIN) return;

  const requiredPermission = getPermissionForRequest(request);
  if (!requiredPermission) {
    return reply.code(403).send({
      success: false,
      error: "ADMIN_PERMISSION_NOT_CONFIGURED",
      message: "Route quản trị chưa được ánh xạ vào ma trận quyền.",
    });
  }

  const permissions = request.adminAuth.permissions ?? getDefaultAdminPermissions();
  if (!permissions.includes(requiredPermission)) {
    return reply.code(403).send({
      success: false,
      error: "ADMIN_PERMISSION_FORBIDDEN",
      requiredPermission,
    });
  }
}
