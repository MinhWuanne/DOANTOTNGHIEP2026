import { ComplaintStatus, ComplaintActorType } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";

const INTERVAL_MS = 60_000;
const IDLE_CLOSE_MS = 3 * 24 * 60 * 60 * 1000;
const BATCH_SIZE = 100;

let timer: ReturnType<typeof setInterval> | null = null;
let isRunning = false;

/**
 * Enforces the complaint lifecycle rules:
 * - Close open complaints after 3 days without activity.
 * - Record an SLA_OVERDUE history event once when the 24-hour first-response
 *   deadline passes. The assigned Admin IDs are included in the server log
 *   so the deployment's log/alert pipeline can notify the responsible team.
 */
export async function runComplaintLifecycleScheduler() {
  if (isRunning) return;
  isRunning = true;

  try {
    const now = new Date();

    // Repair legacy unassigned open tickets before enforcing assigned-only access.
    const unassigned = await prisma.complaint.findMany({
      where: {
        status: { in: [ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS] },
        assignments: { none: {} },
      },
      select: { id: true },
      orderBy: { createdAt: "asc" },
      take: BATCH_SIZE,
    });
    if (unassigned.length > 0) {
      const activeAdmins = await prisma.adminAccount.findMany({
        where: { role: "ADMIN", status: "ACTIVE" },
        select: { id: true },
        orderBy: { id: "asc" },
      });
      if (activeAdmins.length > 0) {
        const workload = await prisma.complaintAssignment.groupBy({
          by: ["adminId"],
          where: {
            adminId: { in: activeAdmins.map((admin) => admin.id) },
            complaint: { status: { in: [ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS] } },
          },
          _count: { _all: true },
        });
        const counts = new Map(workload.map((item) => [item.adminId.toString(), item._count._all]));
        for (const ticket of unassigned) {
          const target = [...activeAdmins].sort((a, b) =>
            (counts.get(a.id.toString()) ?? 0) - (counts.get(b.id.toString()) ?? 0) ||
            (a.id < b.id ? -1 : 1),
          )[0];
          if (!target) continue;
          await prisma.complaintAssignment.createMany({
            data: [{ complaintId: ticket.id, adminId: target.id }],
            skipDuplicates: true,
          });
          counts.set(target.id.toString(), (counts.get(target.id.toString()) ?? 0) + 1);
          await prisma.complaintHistory.create({
            data: {
              complaintId: ticket.id,
              actorType: ComplaintActorType.ADMIN,
              actorAdminId: target.id,
              action: "AUTO_ASSIGNED",
              oldValue: null,
              newValue: JSON.stringify({ adminId: target.id.toString(), reason: "Legacy unassigned ticket" }),
            },
          });
        }
      }
    }

    const idleCutoff = new Date(now.getTime() - IDLE_CLOSE_MS);
    const idleComplaints = await prisma.complaint.findMany({
      where: {
        status: { in: [ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS] },
        updatedAt: { lte: idleCutoff },
      },
      select: {
        id: true,
        ticketCode: true,
        status: true,
      },
      orderBy: { updatedAt: "asc" },
      take: BATCH_SIZE,
    });

    let autoClosed = 0;
    for (const item of idleComplaints) {
      const result = await prisma.complaint.updateMany({
        where: {
          id: item.id,
          status: { in: [ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS] },
          updatedAt: { lte: idleCutoff },
        },
        data: {
          status: ComplaintStatus.RESOLVED,
          resolutionReason: "Tự động đóng do không có hoạt động trong 3 ngày.",
          closedAt: now,
          responsePending: false,
        },
      });

      if (result.count !== 1) continue;
      await prisma.complaintHistory.create({
        data: {
          complaintId: item.id,
          actorType: ComplaintActorType.ADMIN,
          action: "AUTO_CLOSED_INACTIVE",
          oldValue: JSON.stringify({ status: item.status }),
          newValue: JSON.stringify({
            status: ComplaintStatus.RESOLVED,
            reason: "Không có hoạt động trong 3 ngày.",
            closedAt: now.toISOString(),
          }),
        },
      });
      autoClosed += 1;
      console.info("[ComplaintLifecycle] Auto-closed inactive ticket:", item.ticketCode);
    }

    const overdue = await prisma.complaint.findMany({
      where: {
        status: { in: [ComplaintStatus.PENDING, ComplaintStatus.IN_PROGRESS] },
        responsePending: true,
        responseDueAt: { lte: now },
      },
      select: {
        id: true,
        ticketCode: true,
        responseDueAt: true,
        assignments: { select: { adminId: true } },
        histories: {
          where: { action: "SLA_OVERDUE" },
          select: { id: true },
          take: 1,
        },
      },
      take: BATCH_SIZE,
    });

    let newlyOverdue = 0;
    for (const item of overdue) {
      if (item.histories.length > 0) continue;
      await prisma.complaintHistory.create({
        data: {
          complaintId: item.id,
          actorType: ComplaintActorType.ADMIN,
          action: "SLA_OVERDUE",
          oldValue: null,
          newValue: JSON.stringify({
            responseDueAt: item.responseDueAt?.toISOString() ?? null,
            detectedAt: now.toISOString(),
            assignedAdminIds: item.assignments.map((assignment) => assignment.adminId.toString()),
          }),
        },
      });
      newlyOverdue += 1;
      console.warn("[ComplaintLifecycle] SLA OVERDUE:", {
        ticketCode: item.ticketCode,
        assignedAdminIds: item.assignments.map((assignment) => assignment.adminId.toString()),
        responseDueAt: item.responseDueAt,
      });
    }

    if (autoClosed || newlyOverdue) {
      console.info("[ComplaintLifecycle] Summary:", { autoClosed, newlyOverdue });
    }
  } catch (error) {
    console.error("[ComplaintLifecycle] Failed:", error);
  } finally {
    isRunning = false;
  }
}

export function startComplaintLifecycleScheduler() {
  if (timer) return;
  timer = setInterval(() => void runComplaintLifecycleScheduler(), INTERVAL_MS);
  timer.unref();
  void runComplaintLifecycleScheduler();
  console.log("[ComplaintLifecycle] Started");
}

export function stopComplaintLifecycleScheduler() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
  console.log("[ComplaintLifecycle] Stopped");
}
