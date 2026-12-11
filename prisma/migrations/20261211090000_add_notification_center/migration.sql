CREATE TABLE `notifications` (
  `id` BIGINT NOT NULL AUTO_INCREMENT,
  `recipientType` VARCHAR(20) NOT NULL,
  `recipientId` BIGINT NOT NULL,
  `type` VARCHAR(60) NOT NULL,
  `title` VARCHAR(180) NOT NULL,
  `message` TEXT NOT NULL,
  `targetUrl` VARCHAR(500) NULL,
  `metadata` JSON NULL,
  `readAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,
  INDEX `notifications_recipientType_recipientId_createdAt_idx` (`recipientType`, `recipientId`, `createdAt`),
  INDEX `notifications_recipientType_recipientId_readAt_createdAt_idx` (`recipientType`, `recipientId`, `readAt`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
