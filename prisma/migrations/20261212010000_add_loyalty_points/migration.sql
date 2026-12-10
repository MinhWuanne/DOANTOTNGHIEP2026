CREATE TABLE `points_accounts` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `accountId` BIGINT NOT NULL,
  `balance` INT NOT NULL DEFAULT 0,
  `lifetimeEarned` INT NOT NULL DEFAULT 0,
  `lifetimeSpent` INT NOT NULL DEFAULT 0,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  UNIQUE INDEX `points_accounts_accountId_key`(`accountId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `points_accounts_accountId_fkey` FOREIGN KEY (`accountId`) REFERENCES `user_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

INSERT INTO `points_accounts` (`accountId`, `balance`, `lifetimeEarned`, `lifetimeSpent`, `createdAt`, `updatedAt`)
SELECT `id`, 0, 0, 0, CURRENT_TIMESTAMP(3), CURRENT_TIMESTAMP(3)
FROM `user_accounts`
WHERE `platform` = 'MEMBER';

CREATE TABLE `points_transactions` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `pointsAccountId` BIGINT NOT NULL,
  `type` ENUM('EARN','REDEEM','EXPIRE','REFUND_REVERSAL','ADJUSTMENT') NOT NULL,
  `pointsDelta` INT NOT NULL,
  `balanceBefore` INT NOT NULL,
  `balanceAfter` INT NOT NULL,
  `referenceOrderId` BIGINT NULL,
  `sourceTransactionId` BIGINT NULL,
  `createdByAdminId` BIGINT NULL,
  `expiresAt` DATETIME(3) NULL,
  `description` VARCHAR(255) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `points_transactions_sourceTransactionId_key`(`sourceTransactionId`),
  UNIQUE INDEX `points_transactions_referenceOrderId_type_key`(`referenceOrderId`, `type`),
  INDEX `points_transactions_pointsAccountId_createdAt_idx`(`pointsAccountId`, `createdAt`),
  INDEX `points_transactions_expiresAt_idx`(`expiresAt`),
  INDEX `points_transactions_type_createdAt_idx`(`type`, `createdAt`),
  PRIMARY KEY (`id`),
  CONSTRAINT `points_transactions_pointsAccountId_fkey` FOREIGN KEY (`pointsAccountId`) REFERENCES `points_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `orders` ADD COLUMN `pointsRedeemed` INT NOT NULL DEFAULT 0, ADD COLUMN `pointsDiscount` DECIMAL(15,2) NOT NULL DEFAULT 0.00;

CREATE TABLE `points_lots` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `pointsAccountId` BIGINT NOT NULL,
  `sourceTransactionId` BIGINT NOT NULL,
  `originalPoints` INT NOT NULL,
  `remainingPoints` INT NOT NULL,
  `expiresAt` DATETIME(3) NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `points_lots_sourceTransactionId_key`(`sourceTransactionId`),
  INDEX `points_lots_pointsAccountId_expiresAt_remainingPoints_idx`(`pointsAccountId`, `expiresAt`, `remainingPoints`),
  PRIMARY KEY (`id`),
  CONSTRAINT `points_lots_pointsAccountId_fkey` FOREIGN KEY (`pointsAccountId`) REFERENCES `points_accounts`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `points_redemption_allocations` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `redemptionTransactionId` BIGINT NOT NULL,
  `pointsLotId` BIGINT NOT NULL,
  `pointsConsumed` INT NOT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `points_redemption_allocations_redemptionLot_key`(`redemptionTransactionId`, `pointsLotId`),
  INDEX `points_redemption_allocations_redemptionTransactionId_idx`(`redemptionTransactionId`),
  PRIMARY KEY (`id`),
  CONSTRAINT `points_redemption_allocations_pointsLotId_fkey` FOREIGN KEY (`pointsLotId`) REFERENCES `points_lots`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
