import { AccountPlatform, OrderStatus, PaymentStatus, PointsTransactionType } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import type { PrismaClient } from "../../generated/prisma/client.js";

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

const POINTS_PER_SPEND = 10_000;
const POINTS_EXPIRY_MONTHS = 12;

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export class LoyaltyService {
  async getMemberSummary(accountId: bigint | number) {
    const id = BigInt(accountId);
    const account = await prisma.userAccount.findFirst({
      where: { id, platform: AccountPlatform.MEMBER },
      select: { id: true },
    });
    if (!account) throw new Error("MEMBER_ACCOUNT_REQUIRED");

    const points = await prisma.pointsAccount.upsert({
      where: { accountId: id },
      create: { accountId: id },
      update: {},
    });
    const transactions = await prisma.pointsTransaction.findMany({
      where: { pointsAccountId: points.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true, type: true, pointsDelta: true, balanceBefore: true,
        balanceAfter: true, description: true, expiresAt: true, createdAt: true,
      },
    });
    const expiring = await prisma.pointsTransaction.aggregate({
      where: {
        pointsAccountId: points.id,
        type: PointsTransactionType.EARN,
        expiresAt: { gt: new Date(), lte: addMonths(new Date(), 1) },
      },
      _sum: { pointsDelta: true },
    });
    return {
      balance: points.balance,
      lifetimeEarned: points.lifetimeEarned,
      lifetimeSpent: points.lifetimeSpent,
      expiringIn30Days: expiring._sum.pointsDelta ?? 0,
      transactions,
      policy: {
        earnRate: 1,
        spendAmountPerPoint: POINTS_PER_SPEND,
        redemptionRate: 100,
        redemptionValue: 10_000,
        minimumRedemption: 500,
        maximumOrderDiscountPercent: 20,
        expiryMonths: POINTS_EXPIRY_MONTHS,
      },
    };
  }

  async awardForDeliveredOrder(tx: Tx, orderId: bigint) {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: {
        id: true, accountId: true, platform: true, status: true,
        paymentStatus: true, subtotal: true, discount: true,
      },
    });
    if (!order || order.platform !== AccountPlatform.MEMBER ||
        order.status !== OrderStatus.DELIVERED ||
        order.paymentStatus !== PaymentStatus.PAID) return 0;

    const alreadyEarned = await tx.pointsTransaction.findFirst({
      where: { referenceOrderId: order.id, type: PointsTransactionType.EARN },
      select: { id: true },
    });
    if (alreadyEarned) return 0;

    const eligibleSpend = Math.max(0, Math.round(Number(order.subtotal) - Number(order.discount)));
    const earned = Math.floor(eligibleSpend / POINTS_PER_SPEND);
    if (earned <= 0) return 0;

    const account = await tx.pointsAccount.upsert({
      where: { accountId: order.accountId },
      create: { accountId: order.accountId },
      update: {},
    });
    const balanceAfter = account.balance + earned;
    await tx.pointsAccount.update({
      where: { id: account.id },
      data: { balance: { increment: earned }, lifetimeEarned: { increment: earned } },
    });
    await tx.pointsTransaction.create({
      data: {
        pointsAccountId: account.id,
        type: PointsTransactionType.EARN,
        pointsDelta: earned,
        balanceBefore: account.balance,
        balanceAfter,
        referenceOrderId: order.id,
        expiresAt: addMonths(new Date(), POINTS_EXPIRY_MONTHS),
        description: `Tích điểm từ đơn hàng #${order.id.toString()}`,
      },
    });
    return earned;
  }

  async reverseForRefundInTransaction(tx: Tx, orderId: bigint) {
    const earned = await tx.pointsTransaction.findFirst({
      where: { referenceOrderId: orderId, type: PointsTransactionType.EARN },
    });
    if (!earned) return 0;

    const reversed = await tx.pointsTransaction.findFirst({
      where: { referenceOrderId: orderId, type: PointsTransactionType.REFUND_REVERSAL },
    });
    if (reversed) return 0;

    const account = await tx.pointsAccount.findUnique({
      where: { id: earned.pointsAccountId },
    });
    if (!account) return 0;
    const debit = Math.min(account.balance, earned.pointsDelta);
    const balanceAfter = account.balance - debit;
    await tx.pointsAccount.update({
      where: { id: account.id },
      data: { balance: balanceAfter },
    });
    await tx.pointsTransaction.create({
      data: {
        pointsAccountId: account.id,
        type: PointsTransactionType.REFUND_REVERSAL,
        pointsDelta: -debit,
        balanceBefore: account.balance,
        balanceAfter,
        referenceOrderId: orderId,
        description: `Thu hồi điểm do hoàn đơn hàng #${orderId.toString()}`,
      },
    });
    return debit;
  }

  async adjustPoints(accountId: bigint | number, delta: number, reason: string) {
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100_000) {
      throw new Error("INVALID_POINTS_ADJUSTMENT");
    }
    if (!reason.trim()) throw new Error("ADJUSTMENT_REASON_REQUIRED");
    const id = BigInt(accountId);
    return prisma.$transaction(async (tx) => {
      const member = await tx.userAccount.findFirst({
        where: { id, platform: AccountPlatform.MEMBER },
        select: { id: true },
      });
      if (!member) throw new Error("MEMBER_NOT_FOUND");
      const account = await tx.pointsAccount.upsert({
        where: { accountId: id },
        create: { accountId: id },
        update: {},
      });
      if (account.balance + delta < 0) throw new Error("INSUFFICIENT_POINTS");
      const after = account.balance + delta;
      await tx.pointsAccount.update({
        where: { id: account.id },
        data: {
          balance: after,
          ...(delta > 0 ? { lifetimeEarned: { increment: delta } } : { lifetimeSpent: { increment: -delta } }),
        },
      });
      return tx.pointsTransaction.create({
        data: {
          pointsAccountId: account.id,
          type: PointsTransactionType.ADJUSTMENT,
          pointsDelta: delta,
          balanceBefore: account.balance,
          balanceAfter: after,
          description: reason.trim().slice(0, 255),
        },
      });
    });
  }

  async getAdminOverview(page = 1, limit = 20, search = "") {
    const where = {
      account: {
        platform: AccountPlatform.MEMBER,
        ...(search ? {
          OR: [
            { email: { contains: search } },
            { phone: { contains: search } },
            { person: { fullName: { contains: search } } },
          ],
        } : {}),
      },
    };
    const [total, rows, totals] = await Promise.all([
      prisma.pointsAccount.count({ where }),
      prisma.pointsAccount.findMany({
        where, orderBy: { balance: "desc" }, skip: (page - 1) * limit, take: limit,
        select: {
          id: true, accountId: true, balance: true, lifetimeEarned: true, lifetimeSpent: true,
          account: { select: { email: true, phone: true, person: { select: { fullName: true } } } },
        },
      }),
      prisma.pointsAccount.aggregate({
        _sum: { balance: true, lifetimeEarned: true, lifetimeSpent: true },
      }),
    ]);
    return {
      summary: {
        outstandingPoints: totals._sum.balance ?? 0,
        lifetimeIssued: totals._sum.lifetimeEarned ?? 0,
        lifetimeSpent: totals._sum.lifetimeSpent ?? 0,
      },
      members: rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getAdminMemberDetail(accountId: bigint | number) {
    const id = BigInt(accountId);
    const points = await prisma.pointsAccount.findUnique({
      where: { accountId: id },
      include: {
        account: { select: { email: true, phone: true, person: { select: { fullName: true } } } },
        transactions: { orderBy: { createdAt: "desc" }, take: 100 },
      },
    });
    if (!points) throw new Error("POINTS_ACCOUNT_NOT_FOUND");
    return points;
  }
}

export const loyaltyService = new LoyaltyService();
