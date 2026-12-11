import { Prisma, PrismaClient } from "../../generated/prisma/client.js";
import {
  BankAccountStatus,
  BankAccountOwnerType,
  WalletTransactionType,
  WithdrawalStatus,
} from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { publishAccountNotification, publishAdminNotifications } from "../notification/notification-publisher.service.js";

type PrismaTransactionClient = Parameters<
  Parameters<PrismaClient["$transaction"]>[0]
>[0];

export class WalletService {
  // ============================================================
  // GET MEMBER WITHDRAWAL BANK ACCOUNTS
  // Chỉ trả về tài khoản ngân hàng ACTIVE thuộc đúng UserAccount.
  // ============================================================
  async getWithdrawalBankAccounts(
    accountId: bigint | number,
  ) {
    const id = BigInt(accountId);

    const account = await prisma.userAccount.findUnique({
      where: { id },
      select: {
        personId: true,
      },
    });

    if (!account) {
      throw new Error("ACCOUNT_NOT_FOUND");
    }

    const relatedAccounts = await prisma.userAccount.findMany({
      where: {
        personId: account.personId,
        status: "ACTIVE",
      },
      select: {
        id: true,
      },
    });

    const relatedAccountIds = relatedAccounts.map(
      (item) => item.id,
    );

    return prisma.bankAccount.findMany({
      where: {
        ownerType: BankAccountOwnerType.USER,
        ownerAccountId: {
          in: relatedAccountIds,
        },
        status: BankAccountStatus.ACTIVE,
      },
      select: {
        id: true,
        accountNumber: true,
        status: true,
      },
      orderBy: {
        id: "asc",
      },
    });
  }

  // ============================================================
  // CREATE WALLET
  // Mỗi UserAccount chỉ có một Wallet.
  // Wallet được tạo với balance = 0.
  // ============================================================
  async createWallet(accountId: bigint | number) {
    const id = BigInt(accountId);

    const account = await prisma.userAccount.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!account) {
      throw new Error("ACCOUNT_NOT_FOUND");
    }

    const existingWallet = await prisma.wallet.findUnique({
      where: { accountId: id },
    });

    if (existingWallet) {
      throw new Error("WALLET_ALREADY_EXISTS");
    }

    return prisma.wallet.create({
      data: {
        accountId: id,
        balance: new Prisma.Decimal(0),
        reservedBalance: new Prisma.Decimal(0),
      },
      include: {
        account: {
          select: {
            id: true,
            personId: true,
            platform: true,
            email: true,
            phone: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            person: true,
            memberProfile: true,
            franchiseProfile: true,
          },
        },
      },
    });
  }

  // ============================================================
  // GET WALLET
  // ============================================================
  async getWallet(accountId: bigint | number) {
    const id = BigInt(accountId);

    const wallet = await prisma.wallet.findUnique({
      where: { accountId: id },
      include: {
        account: {
          select: {
            id: true,
            personId: true,
            platform: true,
            email: true,
            phone: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            person: true,
            memberProfile: true,
            franchiseProfile: true,
          },
        },
      },
    });

    if (!wallet) {
      throw new Error("WALLET_NOT_FOUND");
    }

    return wallet;
  }

  // ============================================================
  // GET BALANCE
  // ============================================================
  async getBalance(accountId: bigint | number) {
    const wallet = await prisma.wallet.findUnique({
      where: {
        accountId: BigInt(accountId),
      },
      select: {
        id: true,
        balance: true,
        reservedBalance: true,
      },
    });

    if (!wallet) {
      throw new Error("WALLET_NOT_FOUND");
    }

    const avai  async createWithdrawalRequest(
    accountId: bigint | number,
    bankAccountId: bigint | number,
    amount: Prisma.Decimal | number | string,
    note?: string,
  ) {
    const accountIdBigInt = BigInt(accountId);
    const bankAccountIdBigInt = BigInt(bankAccountId);
    const decimalAmount = new Prisma.Decimal(amount);

    if (!decimalAmount.isFinite() || decimalAmount.lte(0)) {
      throw new Error("INVALID_AMOUNT");
    }

    const request = await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: {
          accountId: accountIdBigInt,
        },
      });

      if (!wallet) {
        throw new Error("WALLET_NOT_FOUND");
      }

      const bankAccount = await tx.bankAccount.findUnique({
        where: {
          id: bankAccountIdBigInt,
        },
      });

      if (!bankAccount) {
        throw new Error("BANK_ACCOUNT_NOT_FOUND");
      }

      if (bankAccount.ownerType !== BankAccountOwnerType.USER) {
        throw new Error("INVALID_BANK_ACCOUNT_OWNER");
      }

      if (bankAccount.status !== BankAccountStatus.ACTIVE) {
        throw new Error("BANK_ACCOUNT_NOT_ACTIVE");
      }

      if (bankAccount.ownerAccountId === null) {
        throw new Error("BANK_ACCOUNT_NOT_BELONG_TO_ACCOUNT");
      }

      const [requestingAccount, bankOwnerAccount] =
        await Promise.all([
          tx.userAccount.findUnique({
            where: {
              id: accountIdBigInt,
            },
            select: {
              personId: true,
              status: true,
            },
          }),
          tx.userAccount.findUnique({
            where: {
              id: bankAccount.ownerAccountId,
            },
            select: {
              personId: true,
              status: true,
            },
          }),
        ]);

      if (!requestingAccount || !bankOwnerAccount) {
        throw new Error("ACCOUNT_NOT_FOUND");
      }

      if (
        requestingAccount.status !== "ACTIVE" ||
        bankOwnerAccount.status !== "ACTIVE"
      ) {
        throw new Error("ACCOUNT_NOT_ACTIVE");
      }

      if (
        requestingAccount.personId !== bankOwnerAccount.personId
      ) {
        throw new Error("BANK_ACCOUNT_NOT_BELONG_TO_ACCOUNT");
      }

      // ============================================================
      // W2-A: Atomic reserve
      //
      // available = balance - reservedBalance
      //
      // Chỉ reserve nếu available >= withdrawal amount.
      // UPDATE này được thực hiện atomic để chống race condition
      // khi nhiều withdrawal được tạo đồng thời.
      // ============================================================
      const reserved = await tx.$executeRaw`
      UPDATE wallets
      SET reservedBalance = reservedBalance + ${decimalAmount}
      WHERE id = ${wallet.id}
        AND balance - reservedBalance >= ${decimalAmount}
    `;

      if (reserved !== 1) {
        throw new Error("INSUFFICIENT_AVAILABLE_BALANCE");
      }

      return tx.withdrawalRequest.create({
        data: {
          walletId: wallet.id,
          bankAccountId: bankAccount.id,
          amount: decimalAmount,
          status: WithdrawalStatus.PENDING,
          note,
        },
      });
    });

    const account = await prisma.userAccount.findUnique({
      where: { id: accountIdBigInt },
      select: { id: true, platform: true },
    });
    if (account) {
      await publishAccountNotification({
        recipientType: account.platform,
        recipientId: account.id,
        type: "WALLET_WITHDRAWAL_REQUESTED",
        title: "Đã gửi yêu cầu rút tiền",
        message: `Yêu cầu rút ${decimalAmount.toString()} VNĐ đã được gửi và đang chờ Admin xử lý.`,
        targetUrl: account.platform === "FRANCHISE" ? "/franchise/wallet" : "/member/wallet",
        metadata: { withdrawalRequestId: request.id.toString(), amount: decimalAmount.toString() },
      });
    }
    await publishAdminNotifications({
      type: "WALLET_WITHDRAWAL_NEW",
      title: "Có yêu cầu rút tiền mới",
      message: `Yêu cầu rút ${decimalAmount.toString()} VNĐ đang chờ xử lý.`,
      targetUrl: "/admin/withdrawals",
      metadata: { withdrawalRequestId: request.id.toString(), accountId: accountIdBigInt.toString() },
    });
    return request;
  }
