import { AccountPlatform, OrderStatus, PaymentStatus, PointsTransactionType } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import type { PrismaClient } from "../../generated/prisma/client.js";

type Tx = Parameters<Parameters<PrismaClient["$transaction"]>[0]>[0];

const POINTS_PER_SPEND = 10_000;
const POINTS_EXPIRY_MONTHS = 12;

async function getLockedBalance(tx: Tx, pointsAccountId: bigint): Promise<number> {
  const rows = await tx.$queryRaw<Array<{ balance: number | bigint }>>`SELECT balance FROM points_accounts WHERE id = ${pointsAccountId} FOR UPDATE`;
  if (!rows.length) throw new Error("POINTS_ACCOUNT_NOT_FOUND");
  return Number(rows[0].balance);
}

function addMonths(date: Date, months: number) {
  const result = new Date(date);
  result.setMonth(result.getMonth() + months);
  return result;
}

export class LoyaltyService {
  async getMemberSummary(accountId: bigint | number) {
    const id = BigInt(accountId);
    await this.expirePointsForAccount(id);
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
    const expiring = await prisma.pointsLot.aggregate({
      where: {
        pointsAccountId: points.id,
        remainingPoints: { gt: 0 },
        expiresAt: { gt: new Date(), lte: addMonths(new Date(), 1) },
      },
      _sum: { remainingPoints: true },
    });
    return {
      balance: points.balance,
      lifetimeEarned: points.lifetimeEarned,
      lifetimeSpent: points.lifetimeSpent,
      expiringIn30Days: expiring._sum.remainingPoints ?? 0,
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
    const balanceBefore = await getLockedBalance(tx, account.id);
    const balanceAfter = balanceBefore + earned;
    await tx.pointsAccount.update({
      where: { id: account.id },
      data: { balance: { increment: earned }, lifetimeEarned: { increment: earned } },
    });
    const expiresAt = addMonths(new Date(), POINTS_EXPIRY_MONTHS);
    const earning = await tx.pointsTransaction.create({
      data: {
        pointsAccountId: account.id,
        type: PointsTransactionType.EARN,
        pointsDelta: earned,
        balanceBefore,
        balanceAfter,
        referenceOrderId: order.id,
        expiresAt,
        description: `Tích điểm từ đơn hàng #${order.id.toString()}`,
      },
    });
    await tx.pointsLot.create({
      data: {
        pointsAccountId: account.id,
        sourceTransactionId: earning.id,
        originalPoints: earned,
        remainingPoints: earned,
        expiresAt,
      },
    });
    return earned;
  }

  async reverseForRefundInTransaction(tx: Tx, orderId: bigint) {
    const [earned, redeemed] = await Promise.all([
      tx.pointsTransaction.findFirst({
        where: { referenceOrderId: orderId, type: PointsTransactionType.EARN },
      }),
      tx.pointsTransaction.findFirst({
        where: { referenceOrderId: orderId, type: PointsTransactionType.REDEEM },
      }),
    ]);
    if (!earned && !redeemed) return 0;
    const reversed = await tx.pointsTransaction.findFirst({
      where: { referenceOrderId: orderId, type: PointsTransactionType.REFUND_REVERSAL },
    });
    if (reversed) return 0;

    const pointsAccountId = earned?.pointsAccountId ?? redeemed?.pointsAccountId;
    if (!pointsAccountId) return 0;
    const account = await tx.pointsAccount.findUnique({ where: { id: pointsAccountId } });
    if (!account) return 0;
    const balanceBefore = await getLockedBalance(tx, account.id);

    let earnedToRevoke = 0;
    if (earned) {
      const earnedLot = await tx.pointsLot.findUnique({ where: { sourceTransactionId: earned.id } });
      earnedToRevoke = earnedLot?.remainingPoints ?? 0;
      if (earnedLot && earnedToRevoke > 0) {
        await tx.pointsLot.update({ where: { id: earnedLot.id }, data: { remainingPoints: 0 } });
      }
    }

    let redeemedToRestore = 0;
    if (redeemed) {
      const allocations = await tx.pointsRedemptionAllocation.findMany({
        where: { redemptionTransactionId: redeemed.id },
        include: { pointsLot: true },
      });
      for (const allocation of allocations) {
        if (allocation.pointsLot.expiresAt > new Date()) {
          await tx.pointsLot.update({
            where: { id: allocation.pointsLotId },
            data: { remainingPoints: { increment: allocation.pointsConsumed } },
          });
          redeemedToRestore += allocation.pointsConsumed;
        }
      }
    }

    const netDelta = redeemedToRestore - earnedToRevoke;
    const balanceAfter = balanceBefore + netDelta;
    await tx.pointsAccount.update({ where: { id: account.id }, data: { balance: balanceAfter } });
    await tx.pointsTransaction.create({
      data: {
        pointsAccountId: account.id,
        type: PointsTransactionType.REFUND_REVERSAL,
        pointsDelta: netDelta,
        balanceBefore,
        balanceAfter,
        referenceOrderId: orderId,
        description: `Điều chỉnh điểm do hoàn đơn hàng #${orderId.toString()}`,
      },
    });
    return Math.abs(netDelta);
  }

  async expirePointsForAccount(accountId: bigint) {
    const now = new Date();
    const expiredLots = await prisma.pointsLot.findMany({
      where: {
        pointsAccount: { accountId },
        remainingPoints: { gt: 0 },
        expiresAt: { lte: now },
      },
      select: { id: true, pointsAccountId: true, sourceTransactionId: true },
      orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
    });

    for (const lot of expiredLots) {
      await prisma.$transaction(async (tx) => {
        const balanceBefore = await getLockedBalance(tx, lot.pointsAccountId);
        const lockedLotRows = await tx.$queryRaw<Array<{ remainingPoints: number }>>`SELECT remainingPoints FROM points_lots WHERE id = ${lot.id} FOR UPDATE`;
        const remaining = Number(lockedLotRows[0]?.remainingPoints ?? 0);
        if (remaining <= 0) return;

        const earning = await tx.pointsTransaction.findUnique({
          where: { id: lot.sourceTransactionId },
          select: { referenceOrderId: true },
        });
        const expired = Math.min(balanceBefore, remaining);
        const after = balanceBefore - expired;
        await tx.pointsAccount.update({
          where: { id: lot.pointsAccountId },
          data: { balance: after },
        });
        await tx.pointsLot.update({
          where: { id: lot.id },
          data: { remainingPoints: 0 },
        });
        await tx.pointsTransaction.create({
          data: {
            pointsAccountId: lot.pointsAccountId,
            type: PointsTransactionType.EXPIRE,
            pointsDelta: -expired,
            balanceBefore,
            balanceAfter: after,
            sourceTransactionId: lot.sourceTransactionId,
            referenceOrderId: earning?.referenceOrderId ?? null,
            description: "Điểm tích lũy hết hạn sau 12 tháng",
          },
        });
      });
    }
  }

  async adjustPoints(accountId: bigint | number, delta: number, reason: string, adminId?: string | number) {
    if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 100_000) {
      throw new Error("INVALID_POINTS_ADJUSTMENT");
    }
    if (!reason.trim()) throw new Error("ADJUSTMENT_REASON_REQUIRED");
    const id = BigInt(accountId);
    await this.expirePointsForAccount(id);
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
      const balanceBefore = await getLockedBalance(tx, account.id);
      if (balanceBefore + delta < 0) throw new Error("INSUFFICIENT_POINTS");
      const after = balanceBefore + delta;
      await tx.pointsAccount.update({
        where: { id: account.id },
        data: {
          balance: after,
          ...(delta > 0 ? { lifetimeEarned: { increment: delta } } : {}),
        },
      });
      const adjustment = await tx.pointsTransaction.create({
        data: {
          pointsAccountId: account.id,
          type: PointsTransactionType.ADJUSTMENT,
          createdByAdminId: adminId === undefined ? null : BigInt(adminId),
          pointsDelta: delta,
          balanceBefore,
          balanceAfter: after,
          description: reason.trim().slice(0, 255),
        },
      });

      if (delta > 0) {
        const expiresAt = addMonths(new Date(), POINTS_EXPIRY_MONTHS);
        await tx.pointsLot.create({
          data: {
            pointsAccountId: account.id,
            sourceTransactionId: adjustment.id,
            originalPoints: delta,
            remainingPoints: delta,
            expiresAt,
          },
        });
      } else {
        let pointsToConsume = -delta;
        const lots = await tx.pointsLot.findMany({
          where: { pointsAccountId: account.id, remainingPoints: { gt: 0 } },
          orderBy: [{ expiresAt: "asc" }, { id: "asc" }],
        });
        for (const lot of lots) {
          if (pointsToConsume <= 0) break;
          const consumed = Math.min(pointsToConsume, lot.remainingPoints);
          await tx.pointsLot.update({
            where: { id: lot.id },
            data: { remainingPoints: { decrement: consumed } },
          });
          pointsToConsume -= consumed;
        }
        if (pointsToConsume > 0) throw new Error("INSUFFICIENT_POINTS");
      }
      return adjustment;
    });
  }

  async expireAllPoints() {
    while (true) {
      const accountRows = await prisma.pointsLot.findMany({
        where: { remainingPoints: { gt: 0 }, expiresAt: { lte: new Date() } },
        distinct: ["pointsAccountId"],
        select: { pointsAccountId: true },
        take: 500,
      });
      if (accountRows.length === 0) break;
      for (const row of accountRows) {
        await this.expirePointsForAccount(row.pointsAccountId);
      }
    }
  }

  async getAdminOverview(page = 1, limit = 20, search = "") {
    await prisma.$executeRaw`INSERT INTO points_accounts (accountId, balance, lifetimeEarned, lifetimeSpent, createdAt, updatedAt)
      SELECT ua.id, 0, 0, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
      FROM user_accounts ua
      LEFT JOIN points_accounts pa ON pa.accountId = ua.id
      WHERE ua.platform = 'MEMBER' AND pa.id IS NULL`;
    await this.expireAllPoints();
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
