import { commissionService } from "./commission.service.js";

const INTERVAL_MS = 5_000;

let timer: ReturnType<typeof setInterval> | null = null;
let isRunning = false;

async function runCommissionApproval() {
  if (isRunning) return;
  isRunning = true;

  try {
    const reviewResult =
      await commissionService.finalizePendingCommissionReviews();

    if (
      reviewResult.approved > 0 ||
      reviewResult.held > 0 ||
      reviewResult.failed > 0
    ) {
      console.log("[CommissionReviewScheduler]", reviewResult);
    }

    // Payout remains a separate step and only runs for APPROVED commissions.
    const paymentResult =
      await commissionService.payEligibleCommissions();

    if (paymentResult.paid > 0 || paymentResult.failed > 0) {
      console.log("[CommissionPaymentScheduler]", paymentResult);
    }
  } catch (error) {
    console.error("[CommissionReviewScheduler] Failed:", error);
  } finally {
    isRunning = false;
  }
}

export function startCommissionApprovalScheduler() {
  if (timer) return;

  timer = setInterval(() => {
    void runCommissionApproval();
  }, INTERVAL_MS);

  timer.unref();
  void runCommissionApproval();
  console.log("[CommissionReviewScheduler] Started");
}

export function stopCommissionApprovalScheduler() {
  if (!timer) return;

  clearInterval(timer);
  timer = null;
  console.log("[CommissionReviewScheduler] Stopped");
}
