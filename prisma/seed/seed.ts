
import "dotenv/config";
import bcrypt from "bcrypt";
import { PrismaClient } from "../../src/generated/prisma/client.js";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";

const DATABASE_NAME = "ecommerce_platform";

const adapter = new PrismaMariaDb({
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? "root",
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME ?? DATABASE_NAME,
  connectionLimit: 5,
});

const prisma = new PrismaClient({ adapter });

async function clearBusinessData(tx: any) {
  // Complaint
  await tx.complaintAttachment.deleteMany();
  await tx.complaintMessage.deleteMany();
  await tx.complaintAssignment.deleteMany();
  await tx.complaintHistory.deleteMany();
  await tx.complaint.deleteMany();

  // Financial adjustments and banking
  await tx.financialAdjustment.deleteMany();
  await tx.bankTransaction.deleteMany();
  await tx.paymentInstruction.deleteMany();

  // Orders and commissions
  await tx.commissionTransaction.deleteMany();
  await tx.returnRequest.deleteMany();
  await tx.inventoryIssueItem.deleteMany();
  await tx.inventoryIssue.deleteMany();
  await tx.orderItem.deleteMany();
  await tx.order.deleteMany();

  // Inventory receipts
  await tx.inventoryReceiptItem.deleteMany();
  await tx.inventoryReceipt.deleteMany();

  // Cart, withdrawals and wallets
  await tx.cartItem.deleteMany();
  await tx.cart.deleteMany();
  await tx.withdrawalRequest.deleteMany();
  await tx.walletTransaction.deleteMany();
  await tx.wallet.deleteMany();

  // Loyalty
  await tx.pointsRedemptionAllocation.deleteMany();
  await tx.pointsLot.deleteMany();
  await tx.pointsTransaction.deleteMany();
  await tx.pointsAccount.deleteMany();

  // Notifications and logs
  await tx.notification.deleteMany();
  await tx.adminAuditLog.deleteMany();

  // User-related data
  await tx.referralRelationship.deleteMany();
  await tx.memberProfile.deleteMany();
  await tx.franchiseProfile.deleteMany();
  await tx.address.deleteMany();
  await tx.userAccount.deleteMany();
  await tx.person.deleteMany();

  // Catalog and inventory
  await tx.inventory.deleteMany();
  await tx.productImage.deleteMany();
  await tx.productVariant.deleteMany();
  await tx.product.deleteMany();
  await tx.category.deleteMany();

  // Configuration
  await tx.commissionRule.deleteMany();
  await tx.bankAccount.deleteMany();

  // Intentionally preserve:
  // AdminAccount
  // DemoClockState
}

async function main() {
  if (process.env.SEED_ALLOW_RESET !== "true") {
    throw new Error(
      "SEED_RESET_NOT_CONFIRMED: Set SEED_ALLOW_RESET=true before running.",
    );
  }

  const database = process.env.DB_NAME ?? DATABASE_NAME;

  if (database !== DATABASE_NAME) {
    throw new Error(
      `SEED_DATABASE_MISMATCH: Refusing to reset "${database}".`,
    );
  }

  console.log("Starting clean development seed...");
  console.log(`Target database: ${database}`);

  // Preserve the complete existing Admin records.
  const adminsBefore = await prisma.adminAccount.findMany({
    select: {
      id: true,
      username: true,
      email: true,
      passwordHash: true,
      role: true,
      status: true,
      createdById: true,
      permissions: true,
    },
    orderBy: { id: "asc" },
  });

  console.log(`Preserving ${adminsBefore.length} Admin account(s).`);

  await prisma.$transaction(
    async (tx) => {
      // 1. Clear old business data.
      await clearBusinessData(tx);

      // 2. Shop bank account.
      await tx.bankAccount.create({
        data: {
          accountNumber: "DUCKBANK-SHOP-001",
          ownerType: "SHOP",
          ownerAccountId: null,
          balance: 100000000,
          status: "ACTIVE",
        },
      });

      // 3. Commission rules.
      await tx.commissionRule.createMany({
        data: [
          {
            name: "Member Commission - Up to 500K",
            platform: "MEMBER",
            percentage: 0.5,
            thresholdAmount: 500000,
            isActive: true,
          },
          {
            name: "Member Commission - Above 500K",
            platform: "MEMBER",
            percentage: 1,
            thresholdAmount: 500000,
            isActive: true,
          },
          {
            name: "Franchise Commission - Up to 1500K",
            platform: "FRANCHISE",
            percentage: 1.5,
            thresholdAmount: 1500000,
            isActive: true,
          },
          {
            name: "Franchise Commission - Above 1500K",
            platform: "FRANCHISE",
            percentage: 3,
            thresholdAmount: 1500000,
            isActive: true,
          },
        ],
      });

      // 4. Persons.
      const persons = [
        {
          key: "A",
          fullName: "Nguyen Van A",
          email: "nguyenvana@example.com",
          phone: "0900000001",
        },
        {
          key: "B",
          fullName: "Tran Thi B",
          email: "tranthib@example.com",
          phone: "0900000002",
        },
        {
          key: "C",
          fullName: "Le Van C",
          email: "levanc@example.com",
          phone: "0900000003",
        },
        {
          key: "D",
          fullName: "Pham Thi D",
          email: "phamthid@example.com",
          phone: "0900000004",
        },
        {
          key: "E",
          fullName: "Hoang Van D",
          email: "hoangvand@example.com",
          phone: "0900000005",
        },
        {
          key: "F",
          fullName: "Vo Thi E",
          email: "vothie@example.com",
          phone: "0900000006",
        },
        {
          key: "G",
          fullName: "Nguyen Van E",
          email: "nguyenvane@example.com",
          phone: "0900000007",
        },
        {
          key: "H",
          fullName: "Dang Thi F",
          email: "dangthif@example.com",
          phone: "0900000008",
        },
        {
          key: "I",
          fullName: "Bui Thi G",
          email: "buithig@example.com",
          phone: "0900000009",
        },
      ];

      const personMap = new Map<string, any>();

      for (const person of persons) {
        const created = await tx.person.create({
          data: {
            fullName: person.fullName,
            email: person.email,
            phone: person.phone,
          },
        });

        personMap.set(person.key, created);
      }

      // 5. Test accounts.
      const memberPasswordHash = await bcrypt.hash(
        "Member@123456",
        12,
      );

      const franchisePasswordHash = await bcrypt.hash(
        "Franchise@123456",
        12,
      );

      const accounts = [
        {
          key: "memberA",
          person: "A",
          platform: "MEMBER",
          passwordHash: memberPasswordHash,
        },
        {
          key: "memberC",
          person: "C",
          platform: "MEMBER",
          passwordHash: memberPasswordHash,
        },
        {
          key: "memberD",
          person: "D",
          platform: "MEMBER",
          passwordHash: memberPasswordHash,
        },
        {
          key: "memberE",
          person: "G",
          platform: "MEMBER",
          passwordHash: memberPasswordHash,
        },
        {
          key: "memberF",
          person: "H",
          platform: "MEMBER",
          passwordHash: memberPasswordHash,
        },
        {
          key: "memberG",
          person: "I",
          platform: "MEMBER",
          passwordHash: memberPasswordHash,
        },
        {
          key: "franchiseA",
          person: "A",
          platform: "FRANCHISE",
          passwordHash: franchisePasswordHash,
        },
        {
          key: "franchiseB",
          person: "B",
          platform: "FRANCHISE",
          passwordHash: franchisePasswordHash,
        },
        {
          key: "franchiseD",
          person: "E",
          platform: "FRANCHISE",
          passwordHash: franchisePasswordHash,
        },
        {
          key: "franchiseE",
          person: "F",
          platform: "FRANCHISE",
          passwordHash: franchisePasswordHash,
        },
      ] as const;

      const accountMap = new Map<string, any>();

      for (const account of accounts) {
        const person = personMap.get(account.person);

        const created = await tx.userAccount.create({
          data: {
            personId: person.id,
            platform: account.platform,
            email: person.email,
            phone: person.phone,
            passwordHash: account.passwordHash,
            status: "ACTIVE",
          },
        });

        accountMap.set(account.key, created);
      }

      // 6. Member profiles.
      await tx.memberProfile.createMany({
        data: [
          { accountId: accountMap.get("memberA").id, referralCode: "MB000001" },
          { accountId: accountMap.get("memberC").id, referralCode: "MB000002" },
          { accountId: accountMap.get("memberD").id, referralCode: "MB000003" },
          { accountId: accountMap.get("memberE").id, referralCode: "MB000004" },
          { accountId: accountMap.get("memberF").id, referralCode: "MB000005" },
          { accountId: accountMap.get("memberG").id, referralCode: "MB000006" },
        ],
      });

      // 7. Franchise profiles.
      await tx.franchiseProfile.createMany({
        data: [
          {
            accountId: accountMap.get("franchiseA").id,
            franchiseCode: "FR000001",
            status: "ACTIVE",
          },
          {
            accountId: accountMap.get("franchiseB").id,
            franchiseCode: "FR000002",
            status: "ACTIVE",
          },
          {
            accountId: accountMap.get("franchiseD").id,
            franchiseCode: "FR000003",
            status: "ACTIVE",
          },
          {
            accountId: accountMap.get("franchiseE").id,
            franchiseCode: "FR000004",
            status: "ACTIVE",
          },
        ],
      });

      // 8. Addresses.
      const addressData = [
        {
          person: "A",
          receiverName: "Nguyen Van A",
          phone: "0900000001",
          addressLine: "25 Hang Bong",
          ward: "Hang Bong",
          district: "Hoan Kiem",
        },
        {
          person: "B",
          receiverName: "Tran Thi B",
          phone: "0900000002",
          addressLine: "120 Nguyen Trai",
          ward: "Thuong Dinh",
          district: "Thanh Xuan",
        },
        {
          person: "C",
          receiverName: "Le Van C",
          phone: "0900000003",
          addressLine: "15 Tran Phu",
          ward: "Van Quan",
          district: "Ha Dong",
        },
        {
          person: "D",
          receiverName: "Pham Thi D",
          phone: "0900000004",
          addressLine: "50 Bach Mai",
          ward: "Bach Mai",
          district: "Hai Ba Trung",
        },
        {
          person: "E",
          receiverName: "Hoang Van D",
          phone: "0900000005",
          addressLine: "80 Cau Giay",
          ward: "Dich Vong",
          district: "Cau Giay",
        },
        {
          person: "F",
          receiverName: "Vo Thi E",
          phone: "0900000006",
          addressLine: "10 Nguyen Van Cu",
          ward: "Bo De",
          district: "Long Bien",
        },
      ];

      for (const address of addressData) {
        await tx.address.create({
          data: {
            personId: personMap.get(address.person).id,
            type: "HOME",
            receiverName: address.receiverName,
            phone: address.phone,
            addressLine: address.addressLine,
            ward: address.ward,
            district: address.district,
            province: "Ha Noi",
            isDefault: true,
          },
        });
      }

      // 9. Twenty actual categories.
      // "Áo Nam", "Quần Nam", and "Giày" are menu headings,
      // not Category records.

      const categorySeed = [
        { name: "Áo thun", slug: "ao-thun", description: "Áo thun nam." },
        { name: "Áo polo", slug: "ao-polo", description: "Áo polo nam." },
        { name: "Áo sơ mi", slug: "ao-somi", description: "Áo sơ mi nam." },
        { name: "Áo khoác", slug: "ao-khoac", description: "Áo khoác nam." },
        { name: "Áo nỉ", slug: "ao-ni", description: "Áo nỉ nam." },
        { name: "Hoodies", slug: "hoodies", description: "Hoodie nam." },
        {
          name: "Tank top / Áo ba lỗ",
          slug: "tank-top-ao-ba-lo",
          description: "Áo ba lỗ nam.",
        },
        {
          name: "Set quần áo",
          slug: "set-quan-ao",
          description: "Bộ quần áo nam.",
        },
        { name: "Quần jean", slug: "quan-jean", description: "Quần jean nam." },
        { name: "Quần short", slug: "quan-short", description: "Quần short nam." },
        { name: "Quần kaki", slug: "quan-kaki", description: "Quần kaki nam." },
        { name: "Jogger", slug: "jogger", description: "Quần jogger nam." },
        { name: "Quần tây", slug: "quan-tay", description: "Quần tây nam." },
        { name: "Quần boxer", slug: "quan-boxer", description: "Quần boxer nam." },
        { name: "Nhóm giày", slug: "nhom-giay", description: "Giày nam." },
        {
          name: "Túi ví balo",
          slug: "tui-vi-balo",
          description: "Túi, ví và balo.",
        },
        { name: "Nón", slug: "non", description: "Nón nam." },
        {
          name: "Thắt lưng",
          slug: "that-lung",
          description: "Thắt lưng nam.",
        },
        { name: "Vớ", slug: "vo", description: "Vớ nam." },
        { name: "Mắt kính", slug: "mat-kinh", description: "Mắt kính." },
      ];

      await tx.category.createMany({
        data: categorySeed,
      });

      // No Wallet, ReferralRelationship, Cart, Order,
      // Product, ProductVariant, Inventory, Loyalty,
      // Notification, or transaction records are created.

      // 10. Verify Admin accounts inside the transaction.
      const adminsAfter = await tx.adminAccount.findMany({
        select: {
          id: true,
          username: true,
          email: true,
          passwordHash: true,
          role: true,
          status: true,
          createdById: true,
          permissions: true,
        },
        orderBy: { id: "asc" },
      });

      const serialize = (value: unknown) =>
        JSON.stringify(value, (_, item) =>
          typeof item === "bigint" ? item.toString() : item,
        );

      if (serialize(adminsBefore) !== serialize(adminsAfter)) {
        throw new Error("ADMIN_PRESERVATION_CHECK_FAILED");
      }

      // 11. Verify essential counts.
      const [
        adminCount,
        personCount,
        userAccountCount,
        memberProfileCount,
        franchiseProfileCount,
        addressCount,
        categoryCount,
        commissionRuleCount,
        bankAccountCount,
      ] = await Promise.all([
        tx.adminAccount.count(),
        tx.person.count(),
        tx.userAccount.count(),
        tx.memberProfile.count(),
        tx.franchiseProfile.count(),
        tx.address.count(),
        tx.category.count(),
        tx.commissionRule.count(),
        tx.bankAccount.count(),
      ]);

      if (
        adminCount !== adminsBefore.length ||
        personCount !== 9 ||
        userAccountCount !== 10 ||
        memberProfileCount !== 6 ||
        franchiseProfileCount !== 4 ||
        addressCount !== 6 ||
        categoryCount !== 20 ||
        commissionRuleCount !== 4 ||
        bankAccountCount !== 1
      ) {
        throw new Error("SEED_COUNT_VERIFICATION_FAILED");
      }

      console.log("Seed verification passed.");
      console.log({
        adminCount,
        personCount,
        userAccountCount,
        memberProfileCount,
        franchiseProfileCount,
        addressCount,
        categoryCount,
        commissionRuleCount,
        bankAccountCount,
      });
    },
    {
      maxWait: 10000,
      timeout: 120000,
    },
  );

  console.log("Clean development seed completed.");
}

main()
  .catch((error) => {
    console.error("Clean seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
