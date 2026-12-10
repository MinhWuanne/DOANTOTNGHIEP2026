ALTER TABLE `orders`
ADD COLUMN `commissionReviewUntil` DATETIME(3) NULL;

CREATE INDEX `orders_commissionReviewUntil_idx`
ON `orders`(`commissionReviewUntil`);
