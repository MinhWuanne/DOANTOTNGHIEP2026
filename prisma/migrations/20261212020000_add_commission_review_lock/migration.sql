ALTER TABLE `orders`
ADD COLUMN `commissionReviewUntil` DATETIME(3) NULL;

CREATE INDEX `orders_commissionReviewUntil_idx`
ON `orders`(`commissionReviewUntil`);

ALTER TABLE `commission_transactions`
ADD COLUMN `reviewCompletedAt` DATETIME(3) NULL;

CREATE INDEX `commission_transactions_reviewCompletedAt_idx`
ON `commission_transactions`(`reviewCompletedAt`);
