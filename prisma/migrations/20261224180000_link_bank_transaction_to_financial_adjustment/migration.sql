ALTER TABLE `financial_adjustments`
  ADD COLUMN `bankTransactionId` BIGINT NULL;

CREATE UNIQUE INDEX `financial_adjustments_bankTransactionId_key`
  ON `financial_adjustments`(`bankTransactionId`);

ALTER TABLE `financial_adjustments`
  ADD CONSTRAINT `financial_adjustments_bankTransactionId_fkey`
  FOREIGN KEY (`bankTransactionId`) REFERENCES `bank_transactions`(`id`)
  ON DELETE RESTRICT ON UPDATE CASCADE;
