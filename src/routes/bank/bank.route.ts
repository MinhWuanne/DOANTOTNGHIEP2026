import { FastifyInstance } from "fastify";
import { prisma } from "../../lib/prisma.js";
import {
  BankAccountOwnerType,
  BankAccountStatus,
  PaymentInstructionStatus,
  PaymentInstructionType,
} from "../../generated/prisma/enums.js";
import { bankController } from "../../controllers/bank/bank.controller.js";
import { createMockBankToken, verifyMockBankToken } from "../../middlewares/bank/mockbank-auth.middleware.js";

export async function bankRoutes(app: FastifyInstance) {
  app.addHook("onRequest", async (request, reply) => {
    const pathname = request.url.split("?")[0];
    if (request.method === "OPTIONS" || pathname === "/mockbank/auth/login") return;
    if (!pathname.startsWith("/mockbank/")) return;

    const authorization = request.headers.authorization;
    if (!authorization?.startsWith("Bearer ")) {
      return reply.code(401).send({ success: false, error: "MOCKBANK_AUTHORIZATION_REQUIRED" });
    }
    try {
      verifyMockBankToken(authorization.slice(7).trim());
    } catch {
      return reply.code(401).send({ success: false, error: "MOCKBANK_SESSION_INVALID" });
    }
  });

  app.post("/mockbank/auth/login", async (request, reply) => {
    const body = request.body as { username?: string; password?: string };
    try {
      const accessToken = createMockBankToken(body?.username ?? "", body?.password ?? "");
      return reply.send({ success: true, data: { accessToken, expiresIn: 28800, operator: "MOCKBANK_OPERATOR" } });
    } catch (error) {
      const code = error instanceof Error ? error.message : "MOCKBANK_LOGIN_FAILED";
      return reply.code(code === "MOCKBANK_CREDENTIALS_NOT_CONFIGURED" ? 503 : 401)
        .send({ success: false, error: code });
    }
  });
  // GET /mockbank/payment-instructions/:id — operator-only QR lookup.
  app.get("/mockbank/payment-instructions/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    if (!isPositiveBankId(id)) {
      return reply.code(400).send({ success: false, error: "INVALID_PAYMENT_ID" });
    }
    const instruction = await prisma.paymentInstruction.findUnique({
      where: { id: BigInt(id) },
      include: {
        bankAccount: { select: { id: true, accountNumber: true, ownerType: true, status: true } },
        order: { select: { id: true, accountId: true, orderNumber: true, status: true, paymentStatus: true, paymentMethod: true, platform: true } },
      },
    });
    if (!instruction || instruction.type !== PaymentInstructionType.ORDER_PAYMENT) {
      return reply.code(404).send({ success: false, error: "PAYMENT_INSTRUCTION_NOT_FOUND" });
    }
    if (![PaymentInstructionStatus.WAITING].includes(instruction.status)) {
      return reply.code(409).send({ success: false, error: "PAYMENT_INSTRUCTION_NOT_ACTIVE" });
    }
    if (instruction.expiresAt.getTime() <= Date.now()) {
      return reply.code(410).send({ success: false, error: "PAYMENT_INSTRUCTION_EXPIRED" });
    }
    if (!instruction.order || instruction.order.accountId !== instruction.accountId || instruction.order.platform !== "MEMBER" || instruction.order.paymentMethod !== "BANK_TRANSFER" ||
        instruction.order.paymentStatus === "PAID" ||
        (instruction.order.status !== "PENDING" && instruction.order.status !== "CONFIRMED")) {
      return reply.code(409).send({ success: false, error: "ORDER_NOT_PAYABLE" });
    }
    if (instruction.bankAccount.ownerType !== BankAccountOwnerType.SHOP || instruction.bankAccount.status !== BankAccountStatus.ACTIVE) {
      return reply.code(409).send({ success: false, error: "BANK_ACCOUNT_NOT_ACTIVE" });
    }
    return reply.send({
      success: true,
      data: {
        id: instruction.id.toString(),
        status: instruction.status,
        expectedAmount: instruction.expectedAmount.toString(),
        receivedAmount: instruction.receivedAmount.toString(),
        transferContent: instruction.transferContent,
        expiresAt: instruction.expiresAt,
        destination: {
          id: instruction.bankAccount.id.toString(),
          accountNumber: instruction.bankAccount.accountNumber,
        },
        order: {
          id: instruction.order.id.toString(),
          orderNumber: instruction.order.orderNumber,
        },
      },
    });
  });

  // GET /mockbank/accounts
  app.get(
    "/mockbank/accounts",
    async (_request, reply) => {
      try {
        const accounts = await bankController.listAccounts();

        return reply.send({
          success: true,
          data: accounts.map((account) => ({
            ...account,
            id: account.id.toString(),
            ownerAccountId: account.ownerAccountId?.toString() ?? null,
            balance: account.balance.toString(),
          })),
        });
      } catch (error) {
        return handleBankError(reply, error);
      }
    },
  );

  // GET /mockbank/transactions?accountId=123
  app.get(
    "/mockbank/transactions",
    async (request, reply) => {
      try {
        const query = request.query as {
          accountId?: string;
        };

        if (
          query.accountId !== undefined &&
          !/^[1-9]\d*$/.test(query.accountId)
        ) {
          return reply.code(400).send({
            success: false,
            error: "INVALID_BANK_ACCOUNT_ID",
          });
        }

        const transactions = await bankController.listTransactions(
          query.accountId,
        );

        return reply.send({
          success: true,
          data: transactions.map((transaction) => ({
            ...transaction,
            id: transaction.id.toString(),
            fromBankAccountId:
              transaction.fromBankAccountId?.toString() ?? null,
            toBankAccountId:
              transaction.toBankAccountId?.toString() ?? null,
            paymentInstructionId:
              transaction.paymentInstructionId?.toString() ?? null,
            amount: transaction.amount.toString(),
            fromBankAccount: transaction.fromBankAccount
              ? {
                ...transaction.fromBankAccount,
                id: transaction.fromBankAccount.id.toString(),
              }
              : null,
            toBankAccount: transaction.toBankAccount
              ? {
                ...transaction.toBankAccount,
                id: transaction.toBankAccount.id.toString(),
              }
              : null,
          })),
        });
      } catch (error) {
        return handleBankError(reply, error);
      }
    },
  );

  // POST /mockbank/accounts
  app.post(
    "/mockbank/accounts",
    async (request, reply) => {
      try {
        const body = request.body as {
          ownerType: BankAccountOwnerType;
          ownerAccountId?: string | number;
        };

        if (!Object.values(BankAccountOwnerType).includes(body.ownerType)) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_ACCOUNT_OWNER_TYPE" });
        }
        if (
          body.ownerAccountId !== undefined &&
          !isPositiveBankId(String(body.ownerAccountId))
        ) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_ACCOUNT_ID" });
        }

        const account = await bankController.createAccount(
          body.ownerType,
          body.ownerAccountId,
        );

        return reply.code(201).send({
          success: true,
          data: account,
        });
      } catch (error) {
        return handleBankError(reply, error);
      }
    },
  );

  // GET /mockbank/accounts/:id
  app.get(
    "/mockbank/accounts/:id",
    async (request, reply) => {
      try {
        const params = request.params as {
          id: string;
        };

        if (!isPositiveBankId(params.id)) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_ACCOUNT_ID" });
        }
        const account = await bankController.getAccount(params.id);

        return reply.send({
          success: true,
          data: account,
        });
      } catch (error) {
        return handleBankError(reply, error);
      }
    },
  );


  // PATCH /mockbank/accounts/:id/status
  app.patch(
    "/mockbank/accounts/:id/status",
    async (request, reply) => {
      try {
        const params = request.params as { id: string };
        const body = request.body as { status: BankAccountStatus };
        if (!/^[1-9]\d*$/.test(params.id)) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_ACCOUNT_ID" });
        }
        if (!Object.values(BankAccountStatus).includes(body.status)) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_ACCOUNT_STATUS" });
        }
        const account = await bankController.updateAccountStatus(params.id, body.status);
        return reply.send({
          success: true,
          data: {
            ...account,
            id: account.id.toString(),
            ownerAccountId: account.ownerAccountId?.toString() ?? null,
            balance: account.balance.toString(),
          },
        });
      } catch (error) {
        return handleBankError(reply, error);
      }
    },
  );

  // GET /mockbank/accounts/:id/balance
  app.get(
    "/mockbank/accounts/:id/balance",
    async (request, reply) => {
      try {
        const params = request.params as {
          id: string;
        };

        if (!isPositiveBankId(params.id)) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_ACCOUNT_ID" });
        }
        const balance = await bankController.getBalance(params.id);

        return reply.send({
          success: true,
          data: {
            balance,
          },
        });
      } catch (error) {
        return handleBankError(reply, error);
      }
    },
  );

  // POST /mockbank/accounts/:id/deposit
  app.post(
    "/mockbank/accounts/:id/deposit",
    async (request, reply) => {
      try {
        const params = request.params as {
          id: string;
        };

        const body = request.body as {
          amount: number;
          description?: string;
        };
        if (!isPositiveBankId(params.id)) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_ACCOUNT_ID" });
        }
        if (body.description !== undefined && (typeof body.description !== "string" || body.description.length > 255)) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_TRANSACTION_DESCRIPTION" });
        }

        const account = await bankController.deposit(
          params.id,
          body.amount,
          body.description,
        );

        return reply.send({
          success: true,
          data: account,
        });
      } catch (error) {
        return handleBankError(reply, error);
      }
    },
  );

  // POST /mockbank/transfers
  app.post(
    "/mockbank/transfers",
    async (request, reply) => {
      try {
        const body = request.body as {
          fromBankAccountId: string | number;
          toBankAccountId: string | number;
          amount: number;
          description?: string;
        };
        if (
          !isPositiveBankId(String(body.fromBankAccountId)) ||
          !isPositiveBankId(String(body.toBankAccountId))
        ) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_ACCOUNT_ID" });
        }
        if (body.description !== undefined && (typeof body.description !== "string" || body.description.length > 255)) {
          return reply.code(400).send({ success: false, error: "INVALID_BANK_TRANSACTION_DESCRIPTION" });
        }

        const account = await bankController.transfer(
          body.fromBankAccountId,
          body.toBankAccountId,
          body.amount,
          body.description,
        );

        return reply.send({
          success: true,
          data: account,
        });
      } catch (error) {
        return handleBankError(reply, error);
      }
    },
  );
}

function handleBankError(reply: any, error: unknown) {
  if (!(error instanceof Error)) {
    return reply.code(500).send({
      success: false,
      error: "INTERNAL_SERVER_ERROR",
    });
  }

  const statusMap: Record<string, number> = {
    BANK_ACCOUNT_ALREADY_EXISTS: 400,
    BANK_ACCOUNT_NOT_FOUND: 404,
    BANK_ACCOUNT_NOT_ACTIVE: 400,
    INVALID_AMOUNT: 400,
    BANK_ACCOUNT_STATUS_UNCHANGED: 409,
    BANK_SELF_TRANSFER_NOT_ALLOWED: 400,
    INSUFFICIENT_BANK_BALANCE: 400,
    INVALID_BANK_ACCOUNT_ID: 400,
    INVALID_BANK_ACCOUNT_STATUS: 400,
    INVALID_BANK_ACCOUNT_OWNER_TYPE: 400,
    INVALID_BANK_TRANSACTION_DESCRIPTION: 400,
  };

  const statusCode = statusMap[error.message] ?? 500;

  return reply.code(statusCode).send({
    success: false,
    error: error.message,
  });
}
function isPositiveBankId(value: string): boolean {
  if (!/^[1-9]\d*$/.test(value)) return false;
  try {
    const id = BigInt(value);
    return id > 0n && id <= 9_223_372_036_854_775_807n;
  } catch {
    return false;
  }
}
