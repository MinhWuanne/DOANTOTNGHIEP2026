import { AccountPlatform, OrderStatus, PaymentStatus, ReturnStatus } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { demoClockService } from "../demo-clock/demo-clock.service.js";

export const MEMBERSHIP_TIERS = [
  { key: "DIAMOND", label: "Diamond", minOrders: 10, minSpend: 10_000_000 },
  { key: "PLATINUM", label: "Platinum", minOrders: 7, minSpend: 5_000_000 },
  { key: "GOLD", label: "Gold", minOrders: 5, minSpend: 3_000_000 },
  { key: "SILVER", label: "Silver", minOrders: 3, minSpend: 1_000_000 },
] as const;

type TierKey = "MEMBER" | "SILVER" | "GOLD" | "PLATINUM" | "DIAMOND";

function vietnamQuarterStart(now: Date): { year: number; quarter: number; start: Date } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const quarter = Math.floor((month - 1) / 3) + 1;
  // Quarter boundaries are midnight in Vietnam (UTC+7).
  const start = new Date(Date.UTC(year, (quarter - 1) * 3, 1) - 7 * 60 * 60 * 1000);
  return { year, quarter, start };
}

function quarterPeriod(start: Date) {
  const labelDate = new Date(start.getTime() + 7 * 60 * 60 * 1000);
  const end = new Date(Date.UTC(
    labelDate.getUTCFullYear(),
    labelDate.getUTCMonth() + 3,
    1,
  ) - 7 * 60 * 60 * 1000);
  const vietnamStart = new Date(start.getTime());
  const year = labelDate.getUTCFullYear();
  const quarter = Math.floor(labelDate.getUTCMonth() / 3) + 1;
  return {
    label: `Q${quarter}/${year}`,
    startAt: vietnamStart.toISOString(),
    endAt: end.toISOString(),
    start,
    end,
  };
}

function resolveTier(orderCount: number, totalSpent: number): TierKey {
  const tier = MEMBERSHIP_TIERS.find(
    (item) => orderCount >= item.minOrders && totalSpent >= item.minSpend,
  );
  return tier?.key ?? "MEMBER";
}

async function getQuarterMetrics(accountId: bigint, start: Date, end: Date) {
  const orders = await prisma.order.findMany({
    where: {
      accountId,
      platform: AccountPlatform.MEMBER,
      status: OrderStatus.DELIVERED,
      paymentStatus: PaymentStatus.PAID,
      deliveredAt: { gte: start, lt: end },
    },
    select: {
      subtotal: true,
      discount: true,
      returnRequest: { select: { status: true } },
    },
  });

  const eligibleOrders = orders.filter(
    (order) => order.returnRequest?.status !== ReturnStatus.REFUNDED,
  );
  const totalSpent = eligibleOrders.reduce((sum, order) => {
    const merchandiseSpend = Number(order.subtotal) - Number(order.discount);
    return sum + Math.max(0, merchandiseSpend);
  }, 0);

  return {
    orderCount: eligibleOrders.length,
    totalSpent: Math.round(totalSpent),
    tier: resolveTier(eligibleOrders.length, Math.round(totalSpent)),
  };
}

export async function getMemberMembership(accountId: string | number) {
  const now = await demoClockService.getNow();
  const { start: currentStart } = vietnamQuarterStart(now);
  const localCurrentStart = new Date(currentStart.getTime() + 7 * 60 * 60 * 1000);
  const previousStart = new Date(Date.UTC(
    localCurrentStart.getUTCFullYear(),
    localCurrentStart.getUTCMonth() - 3,
    1,
  ) - 7 * 60 * 60 * 1000);
  const currentPeriod = quarterPeriod(currentStart);
  const previousPeriod = quarterPeriod(previousStart);

  const [previousMetrics, currentMetrics] = await Promise.all([
    getQuarterMetrics(BigInt(accountId), previousPeriod.start, previousPeriod.end),
    getQuarterMetrics(BigInt(accountId), currentPeriod.start, currentPeriod.end),
  ]);

  const currentTier = previousMetrics.tier;
  const achievedTier = currentMetrics.tier;
  const currentTierIndex = MEMBERSHIP_TIERS.findIndex((tier) => tier.key === currentTier);
  const projectedTierIndex = MEMBERSHIP_TIERS.findIndex((tier) => tier.key === achievedTier);

  // If the current-quarter projection is below the active tier, show the
  // active tier's maintenance target. Otherwise, show the next tier above
  // the projected result. Diamond remains the maintenance target at the top.
  const nextTierToReach = projectedTierIndex > currentTierIndex
    ? MEMBERSHIP_TIERS[currentTierIndex === -1 ? MEMBERSHIP_TIERS.length - 1 : currentTierIndex]
    : projectedTierIndex === -1
      ? MEMBERSHIP_TIERS[MEMBERSHIP_TIERS.length - 1]
      : projectedTierIndex === 0
        ? MEMBERSHIP_TIERS[0]
        : MEMBERSHIP_TIERS[projectedTierIndex - 1];

  return {
    currentTier,
    currentTierLabel: currentTier === "MEMBER"
      ? "Member cơ bản"
      : MEMBERSHIP_TIERS.find((tier) => tier.key === currentTier)?.label ?? "Member cơ bản",
    previousQuarter: {
      label: previousPeriod.label,
      orderCount: previousMetrics.orderCount,
      totalSpent: previousMetrics.totalSpent,
      achievedTier: previousMetrics.tier,
    },
    currentQuarter: {
      label: currentPeriod.label,
      startAt: currentPeriod.startAt,
      endAt: currentPeriod.endAt,
      orderCount: currentMetrics.orderCount,
      totalSpent: currentMetrics.totalSpent,
      projectedTier: achievedTier,
      nextTier: nextTierToReach ? {
        key: nextTierToReach.key,
        label: nextTierToReach.label,
        minOrders: nextTierToReach.minOrders,
        minSpend: nextTierToReach.minSpend,
      } : null,
      daysRemaining: Math.max(0, Math.ceil((currentPeriod.end.getTime() - now.getTime()) / 86_400_000)),
    },
    tiers: [...MEMBERSHIP_TIERS].reverse(),
    policy: {
      reviewCycle: "CALENDAR_QUARTER",
      timezone: "Asia/Ho_Chi_Minh",
      spendBasis: "SUBTOTAL_MINUS_DISCOUNT",
      eligibleOrderStatus: "DELIVERED",
      excludedReturnStatus: "REFUNDED",
    },
  };
}
