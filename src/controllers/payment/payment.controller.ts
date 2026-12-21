import { Prisma } from "../../generated/prisma/client.js";
import { PaymentStatus } from "../../generated/prisma/enums.js";
import { paymentService } from "../../services/payment/payment.service.js";

import {
  paymentInstructionService,
} from "../../services/payment/payment-instruction.service.js";
export interface UpdatePaymentStatusRequest {
  status: PaymentStatus;
}

import { prisma } from "../../lib/prisma.js";
import {
  BankAccountOwnerType,
  BankTransactionType,
  PaymentInstructionStatus,
} from "../../generated/prisma/enums.js";

function parsePaymentId(id: string | number): bigint {
  if (
    typeof id !== "string" &&
    typeof id !== "number"
  ) {
    throw new Error("INVALID_PAYMENT_ID");
  }

  const value = String(id).trim();

  if (!/^\d+$/.test(value) || value === "0") {
    throw new Error("INVALID_PAYMENT_ID");
  }

  try {
    return BigInt(value);
  } catch {
    throw new Error("INVALID_PAYMENT_ID");
  }
}

export class PaymentController {
  async getOrderPayment(id: string | number) {
    return paymentService.getOrderPayment(
      parsePaymentId(id),
    );
  }


  async getOrCreateOrderPaymentInstruction(
    orderId: string | number,
    accountId: string | number,
  ) {
    const instruction =
      await paymentInstructionService
        .getOrCreateOrderPaymentInstruction(
          parsePaymentId(orderId),
          parsePaymentId(accountId),
        );

    return {
      id: String(instruction.id),
      type: instruction.type,
      status: instruction.status,
      expectedAmount: String(instruction.expectedAmount),
      receivedAmount: String(instruction.receivedAmount),
      transferContent: instruction.transferContent,
      createdAt: instruction.createdAt,
      expiresAt: instruction.expiresAt,
      bankAccount: instruction.bankAccount
        ? {
          accountNumber:
            instruction.bankAccount.accountNumber,
        }
        : null,
      order: instruction.order
        ? {
          id: String(instruction.order.id),
          orderNumber: instruction.order.orderNumber,
          status: instruction.order.status,
          paymentStatus:
            instruction.order.paymentStatus,
          paymentMethod:
            instruction.order.paymentMethod,
          totalAmount: String(
            instruction.order.totalAmount,
          ),
        }
        : null,
    };
  }

  async getWalletTopUpInstructions(accountId: string | number) {
    return paymentInstructionService.getWalletTopUpInstructions(BigInt(accountId));
  }

  async createWalletTopUpInstruction(
    accountId: string | number,
    amount: string | number,
  ) {
    const instruction =
      await paymentInstructionService
        .createWalletTopUpInstruction(
          parsePaymentId(accountId),
          amount,
        );

    return {
      id: String(instruction.id),
      type: instruction.type,
      status: instruction.status,
      expectedAmount: String(instruction.expectedAmount),
      receivedAmount: String(instruction.receivedAmount),
      transferContent: instruction.transferContent,
      createdAt: instruction.createdAt,
      expiresAt: instruction.expiresAt,
      bankAccount: instruction.bankAccount
        ? {
          accountNumber:
            instruction.bankAccount.accountNumber,
        }
        : null,
    };
  }


  async listPendingBankTransactions() {
    const shopAccounts = await prisma.bankAccount.findMany({
      where: { ownerType: BankAccountOwnerType.SHOP },
      select: { id: true, accountNumber: true },
    });
    const shopAccountIds = shopAccounts.map((account) => account.id);
    if (shopAccountIds.length === 0) {
      return [];
    }

    const [transactions, instructions] = await Promise.all([
      prisma.bankTransaction.findMany({
        where: {
          type: BankTransactionType.TRANSFER,
          toBankAccountId: { in: shopAccountIds },
          paymentInstructionId: null,
        },
        include: {
          fromBankAccount: { select: { id: true, accountNumber: true } },
          toBankAccount: { select: { id: true, accountNumber: true } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 150,
      }),
      prisma.paymentInstruction.findMany({
        where: {
          bankAccountId: { in: shopAccountIds },
          status: {
            in: [
              PaymentInstructionStatus.WAITING,
              PaymentInstructionStatus.EXPIRED,
              PaymentInstructionStatus.COMPLETED,
              PaymentInstructionStatus.MANUAL_APPROVED,
              PaymentInstructionStatus.CANCELLED,
            ],
          },
        },
        include: {
          order: {
            select: {
              id: true,
              orderNumber: true,
              status: true,
              paymentStatus: true,
              paymentMethod: true,
            },
          },
          account: {
            select: {
              id: true,
              person: { select: { fullName: true } },
            },
          },
          bankAccount: { select: { accountNumber: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 500,
      }),
    ]);

    const normalizeReference = (value: string | null | undefined) =>
      (value ?? "").normalize("NFKC").trim().toLocaleUpperCase("en-US").replace(/\s+/g, " ");

    return transactions.map((transaction) => {
      const reference = normalizeReference(transaction.description);
      const sameRecipient = instructions.filter(
        (instruction) => instruction.bankAccountId === transaction.toBankAccountId,
      );
      const exactReference = instructions.filter(
        (instruction) => reference !== "" &&
          normalizeReference(instruction.transferContent) === reference,
      );
      const exactAmount = sameRecipient.filter(
        (instruction) =>
          new Prisma.Decimal(instruction.expectedAmount).equals(transaction.amount),
      );

      const candidateMap = new Map<string, typeof instructions[number]>();
      [...exactReference, ...exactAmount].forEach((instruction) => {
        candidateMap.set(instruction.id.toString(), instruction);
      });

      const candidates = [...candidateMap.values()]
        .sort((a, b) => {
          const aExact = normalizeReference(a.transferContent) === reference ? 1 : 0;
          const bExact = normalizeReference(b.transferContent) === reference ? 1 : 0;
          return bExact - aExact || b.createdAt.getTime() - a.createdAt.getTime();
        })
        .slice(0, 5)
        .map((instruction) => {
          const isExactReference =
            reference !== "" &&
            normalizeReference(instruction.transferContent) === reference;
          const isExactAmount =
            new Prisma.Decimal(instruction.expectedAmount).equals(transaction.amount);
          const isWithinWindow =
            transaction.createdAt >= instruction.createdAt &&
            transaction.createdAt <= instruction.expiresAt;
          return {
            id: instruction.id.toString(),
            type: instruction.type,
            status: instruction.status,
            transferContent: instruction.transferContent,
            expectedAmount: instruction.expectedAmount.toString(),
            receivedAmount: instruction.receivedAmount.toString(),
            expiresAt: instruction.expiresAt,
            bankAccountNumber: instruction.bankAccount.accountNumber,
            orderId: instruction.order?.id.toString() ?? null,
            orderNumber: instruction.order?.orderNumber ?? null,
            orderStatus: instruction.order?.status ?? null,
            orderPaymentStatus: instruction.order?.paymentStatus ?? null,
            orderPaymentMethod: instruction.order?.paymentMethod ?? null,
            accountId: instruction.account.id.toString(),
            customerName: instruction.account.person.fullName,
            isExactReference,
            isExactAmount,
            isRecipientMatch: instruction.bankAccountId === transaction.toBankAccountId,
            isWithinWindow,
            canManualMatch:
              instruction.status === PaymentInstructionStatus.WAITING &&
              instruction.bankAccountId === transaction.toBankAccountId &&
              isExactAmount &&
              isWithinWindow &&
              (instruction.type === "WALLET_TOP_UP" ||
                (instruction.order !== null &&
                  instruction.order.status !== "CANCELLED" &&
                  instruction.order.status !== "RETURNED" &&
                  ["UNPAID", "PENDING"].includes(instruction.order.paymentStatus) &&
                  instruction.order.paymentMethod === "BANK_TRANSFER" &&
                  ["PENDING", "CONFIRMED"].includes(instruction.order.status))),
          };
        });

      let reconciliationStatus:
        | "READY"
        | "REFERENCE_MISMATCH"
        | "AMOUNT_MISMATCH"
        | "RECIPIENT_MISMATCH"
        | "EXPIRED_INSTRUCTION"
        | "DUPLICATE"
        | "INELIGIBLE"
        | "UNMATCHED" = "UNMATCHED";

      if (exactReference.length > 0) {
        const exactAmountReference = exactReference.find((instruction) =>
          new Prisma.Decimal(instruction.expectedAmount).equals(transaction.amount),
        );
        if (exactAmountReference) {
          if (exactAmountReference.bankAccountId !== transaction.toBankAccountId) {
            reconciliationStatus = "RECIPIENT_MISMATCH";
          } else if (
            exactAmountReference.status === PaymentInstructionStatus.COMPLETED ||
            exactAmountReference.status === PaymentInstructionStatus.MANUAL_APPROVED
          ) {
            reconciliationStatus = "DUPLICATE";
          } else if (
            exactAmountReference.status === PaymentInstructionStatus.WAITING &&
            transaction.createdAt <= exactAmountReference.expiresAt &&
            transaction.createdAt >= exactAmountReference.createdAt
          ) {
            const orderEligible =
              exactAmountReference.type === "WALLET_TOP_UP" ||
              (exactAmountReference.order !== null &&
                exactAmountReference.order.status !== "CANCELLED" &&
                exactAmountReference.order.status !== "RETURNED" &&
                ["UNPAID", "PENDING"].includes(exactAmountReference.order.paymentStatus) &&
                exactAmountReference.order.paymentMethod === "BANK_TRANSFER" &&
                ["PENDING", "CONFIRMED"].includes(exactAmountReference.order.status));
            reconciliationStatus = orderEligible ? "READY" : "INELIGIBLE";
          } else {
            reconciliationStatus = "EXPIRED_INSTRUCTION";
          }
        } else {
          reconciliationStatus = exactReference.some(
            (instruction) => instruction.bankAccountId !== transaction.toBankAccountId,
          )
            ? "RECIPIENT_MISMATCH"
            : "AMOUNT_MISMATCH";
        }
      } else if (exactAmount.length > 0) {
        reconciliationStatus = "REFERENCE_MISMATCH";
      }

      return {
        id: transaction.id.toString(),
        type: transaction.type,
        amount: transaction.amount.toString(),
        description: transaction.description,
        createdAt: transaction.createdAt,
        paymentInstructionId: null,
        reconciliationStatus,
        candidateInstructions: candidates,
        fromBankAccount: transaction.fromBankAccount
          ? {
            id: transaction.fromBankAccount.id.toString(),
            accountNumber: transaction.fromBankAccount.accountNumber,
          }
          : null,
        toBankAccount: transaction.toBankAccount
          ? {
            id: transaction.toBankAccount.id.toString(),
            accountNumber: transaction.toBankAccount.accountNumber,
          }
          : null,
      };
    });
  }

  async manualReconcileBankTransaction(
    transactionId: string | number,
    instructionId: string | number,
    adminId: string | number,
    note: string,
  ) {
    return paymentInstructionService.manualReconcileBankTransaction(
      parsePaymentId(transactionId),
      parsePaymentId(instructionId),
      {
        adminId: parsePaymentId(adminId),
        note,
      },
    );
  }

  async processBankTransaction(id: string | number) {
    return paymentInstructionService.processBankTransaction(
      parsePaymentId(id),
    );
  }

  async manualApproveWalletTopUp(
    instructionId: string | number,
    adminId: string | number,
    bankTransactionId: string | number,
    note?: string,
  ) {
    return paymentInstructionService.manualApprove(
      parsePaymentId(instructionId),
      {
        adminId: parsePaymentId(adminId),
        bankTransactionId: parsePaymentId(bankTransactionId),
        note,
      },
    );
  }

  async rejectWalletTopUp(
    instructionId: string | number,
    adminId: string | number,
    note: string,
  ) {
    return paymentInstructionService.rejectWalletTopUp(
      parsePaymentId(instructionId),
      { adminId: parsePaymentId(adminId), note },
    );
  }


  async updatePaymentStatus(
    id: string | number,
    input: UpdatePaymentStatusRequest,
  ) {
    return paymentService.updatePaymentStatus(
      parsePaymentId(id),
      input.status,
    );
  }
}

export const paymentController = new PaymentController();