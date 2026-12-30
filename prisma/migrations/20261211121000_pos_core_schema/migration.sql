-- AlterTable
ALTER TABLE `customer` ADD COLUMN `businessId` INTEGER NULL,
    ADD COLUMN `creditLimit` DECIMAL(12, 2) NULL;

-- AlterTable
ALTER TABLE `product` ADD COLUMN `businessId` INTEGER NULL,
    ADD COLUMN `isActive` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `supplierId` INTEGER NULL,
    ADD COLUMN `taxExempt` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `type` ENUM('PIEZA', 'PAQUETE', 'GRANEL', 'SERVICIO') NOT NULL DEFAULT 'PIEZA',
    ADD COLUMN `unitId` INTEGER NULL;

-- AlterTable
ALTER TABLE `category` ADD COLUMN `businessId` INTEGER NULL;

-- AlterTable
ALTER TABLE `store` ADD COLUMN `businessId` INTEGER NULL;

-- AlterTable
ALTER TABLE `shift` ADD COLUMN `activeTerminalId` INTEGER NULL,
    ADD COLUMN `businessId` INTEGER NULL,
    ADD COLUMN `closedByUserId` INTEGER NULL,
    ADD COLUMN `countedCash` DECIMAL(12, 2) NULL,
    ADD COLUMN `differenceCash` DECIMAL(12, 2) NULL,
    ADD COLUMN `expectedCash` DECIMAL(12, 2) NULL,
    ADD COLUMN `extendedUntil` DATETIME(3) NULL;

-- AlterTable
ALTER TABLE `sale` ADD COLUMN `balanceAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN `businessId` INTEGER NULL,
    ADD COLUMN `cancellationReason` VARCHAR(255) NULL,
    ADD COLUMN `cancelledAt` DATETIME(3) NULL,
    ADD COLUMN `cancelledByUserId` INTEGER NULL,
    ADD COLUMN `clientMutationId` VARCHAR(80) NULL,
    ADD COLUMN `completedAt` DATETIME(3) NULL,
    ADD COLUMN `customerId` INTEGER NULL,
    ADD COLUMN `discountAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN `exemptAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN `folio` INTEGER NULL,
    ADD COLUMN `paidAmount` DECIMAL(12, 2) NULL,
    ADD COLUMN `source` ENUM('ONLINE', 'OFFLINE') NOT NULL DEFAULT 'ONLINE',
    ADD COLUMN `status` ENUM('OPEN', 'COMPLETED', 'CREDIT', 'PARTIALLY_RETURNED', 'RETURNED', 'CANCELLED') NOT NULL DEFAULT 'COMPLETED',
    ADD COLUMN `storeId` INTEGER NULL,
    ADD COLUMN `subtotalNet` DECIMAL(12, 2) NULL,
    ADD COLUMN `taxAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN `terminalId` INTEGER NULL,
    ADD COLUMN `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    MODIFY `paymentMethod` ENUM('EFECTIVO', 'TARJETA', 'TRANSFERENCIA', 'VALE', 'CREDITO') NOT NULL;

-- CreateTable
CREATE TABLE `customer_fiscal_profile` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `customerId` INTEGER NOT NULL,
    `rut` VARCHAR(20) NULL,
    `legalName` VARCHAR(160) NULL,
    `businessSector` VARCHAR(160) NULL,
    `address` VARCHAR(255) NULL,
    `commune` VARCHAR(120) NULL,
    `city` VARCHAR(120) NULL,
    `email` VARCHAR(160) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `CustomerFiscalProfile_customerId_key`(`customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `credit_ledger_entry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `businessId` INTEGER NULL,
    `customerId` INTEGER NOT NULL,
    `type` ENUM('CARGO', 'ABONO', 'AJUSTE', 'REVERSA') NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `balanceAfter` DECIMAL(12, 2) NOT NULL,
    `saleId` INTEGER NULL,
    `appliedSaleId` INTEGER NULL,
    `createdByUserId` INTEGER NULL,
    `notes` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CreditLedgerEntry_customer_created_idx`(`customerId`, `createdAt`),
    INDEX `CreditLedgerEntry_business_customer_idx`(`businessId`, `customerId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `store_product` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `storeId` INTEGER NOT NULL,
    `productId` INTEGER NOT NULL,
    `salePrice` DECIMAL(12, 2) NOT NULL,
    `wholesalePrice` DECIMAL(12, 2) NULL,
    `costAverage` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `costLast` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `stockQuantity` DECIMAL(14, 3) NOT NULL DEFAULT 0.000,
    `minStock` DECIMAL(14, 3) NULL,
    `maxStockRef` DECIMAL(14, 3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `StoreProduct_productId_idx`(`productId`),
    UNIQUE INDEX `StoreProduct_store_product_key`(`storeId`, `productId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `price_tier` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `businessId` INTEGER NULL,
    `storeId` INTEGER NULL,
    `productId` INTEGER NOT NULL,
    `minQty` DECIMAL(14, 3) NOT NULL,
    `maxQty` DECIMAL(14, 3) NULL,
    `price` DECIMAL(12, 2) NOT NULL,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `startsAt` DATETIME(3) NULL,
    `endsAt` DATETIME(3) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `PriceTier_product_store_active_idx`(`productId`, `storeId`, `isActive`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `unit_of_measure` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `businessId` INTEGER NULL,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(80) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `UnitOfMeasure_business_code_key`(`businessId`, `code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `supplier` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `businessId` INTEGER NULL,
    `code` VARCHAR(40) NULL,
    `name` VARCHAR(160) NOT NULL,
    `contactName` VARCHAR(120) NULL,
    `phone` VARCHAR(60) NULL,
    `email` VARCHAR(160) NULL,
    `address` VARCHAR(255) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Supplier_businessId_idx`(`businessId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `code` VARCHAR(30) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Business_code_key`(`code`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `business_user` (
    `businessId` INTEGER NOT NULL,
    `userId` INTEGER NOT NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,

    INDEX `BusinessUser_userId_idx`(`userId`),
    PRIMARY KEY (`businessId`, `userId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cash_movement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `businessId` INTEGER NULL,
    `storeId` INTEGER NOT NULL,
    `terminalId` INTEGER NULL,
    `shiftId` INTEGER NULL,
    `userId` INTEGER NOT NULL,
    `type` ENUM('ENTRADA', 'SALIDA') NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `reason` VARCHAR(200) NOT NULL,
    `authorizationId` INTEGER NULL,
    `saleId` INTEGER NULL,
    `saleReturnId` INTEGER NULL,
    `creditEntryId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `CashMovement_shift_created_idx`(`shiftId`, `createdAt`),
    INDEX `CashMovement_store_created_idx`(`storeId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sale_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `saleId` INTEGER NOT NULL,
    `storeProductId` INTEGER NULL,
    `productId` INTEGER NULL,
    `productCode` VARCHAR(80) NULL,
    `productName` VARCHAR(160) NOT NULL,
    `quantity` DECIMAL(14, 3) NOT NULL,
    `unitPrice` DECIMAL(12, 2) NOT NULL,
    `netUnitPrice` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `taxUnitAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `taxExempt` BOOLEAN NOT NULL DEFAULT false,
    `costUnit` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `discountAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `priceRule` ENUM('NORMAL', 'MAYOREO', 'PROMOTION') NOT NULL DEFAULT 'NORMAL',
    `returnedQuantity` DECIMAL(14, 3) NOT NULL DEFAULT 0.000,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SaleItem_saleId_idx`(`saleId`),
    INDEX `SaleItem_productId_idx`(`productId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sale_payment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `saleId` INTEGER NOT NULL,
    `method` ENUM('EFECTIVO', 'TARJETA', 'TRANSFERENCIA', 'VALE', 'CREDITO') NOT NULL,
    `amount` DECIMAL(12, 2) NOT NULL,
    `comment` VARCHAR(200) NULL,
    `reference` VARCHAR(80) NULL,
    `authorizationId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SalePayment_sale_method_idx`(`saleId`, `method`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sale_return` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `businessId` INTEGER NULL,
    `storeId` INTEGER NULL,
    `saleId` INTEGER NOT NULL,
    `cashierUserId` INTEGER NOT NULL,
    `supervisorUserId` INTEGER NULL,
    `authorizationId` INTEGER NULL,
    `reason` VARCHAR(255) NOT NULL,
    `refundMethod` ENUM('EFECTIVO', 'TARJETA', 'TRANSFERENCIA', 'VALE') NULL,
    `totalAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SaleReturn_sale_created_idx`(`saleId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sale_return_item` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `saleReturnId` INTEGER NOT NULL,
    `saleItemId` INTEGER NOT NULL,
    `productId` INTEGER NULL,
    `productCode` VARCHAR(80) NULL,
    `productName` VARCHAR(160) NOT NULL,
    `quantity` DECIMAL(14, 3) NOT NULL,
    `unitPrice` DECIMAL(12, 2) NOT NULL,
    `netUnitPrice` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `taxUnitAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `costUnit` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SaleReturnItem_return_idx`(`saleReturnId`),
    INDEX `SaleReturnItem_saleItem_idx`(`saleItemId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `inventory_movement` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `businessId` INTEGER NULL,
    `storeId` INTEGER NOT NULL,
    `storeProductId` INTEGER NULL,
    `productId` INTEGER NULL,
    `type` ENUM('COMPRA', 'VENTA', 'DEVOLUCION', 'AJUSTE', 'MERMA', 'TRASPASO_ENTRADA', 'TRASPASO_SALIDA', 'APERTURA') NOT NULL,
    `quantity` DECIMAL(14, 3) NOT NULL,
    `stockBefore` DECIMAL(14, 3) NOT NULL,
    `stockAfter` DECIMAL(14, 3) NOT NULL,
    `unitCost` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `referenceType` VARCHAR(40) NULL,
    `referenceId` INTEGER NULL,
    `userId` INTEGER NULL,
    `shiftId` INTEGER NULL,
    `saleId` INTEGER NULL,
    `saleReturnId` INTEGER NULL,
    `notes` VARCHAR(255) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `InventoryMovement_store_product_created_idx`(`storeId`, `productId`, `createdAt`),
    INDEX `InventoryMovement_storeProduct_created_idx`(`storeProductId`, `createdAt`),
    INDEX `InventoryMovement_reference_idx`(`referenceType`, `referenceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `fiscal_document` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `businessId` INTEGER NULL,
    `storeId` INTEGER NULL,
    `saleId` INTEGER NULL,
    `saleReturnId` INTEGER NULL,
    `relatedDocumentId` INTEGER NULL,
    `type` ENUM('BOLETA', 'FACTURA', 'NOTA_CREDITO') NOT NULL,
    `status` ENUM('PENDING', 'ISSUED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
    `folioSii` VARCHAR(80) NULL,
    `receiverRut` VARCHAR(20) NULL,
    `receiverName` VARCHAR(160) NULL,
    `subtotalNet` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `exemptAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `taxAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `totalAmount` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    `xmlContent` TEXT NULL,
    `pdfUrl` VARCHAR(500) NULL,
    `issuedAt` DATETIME(3) NULL,
    `cancelledAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `FiscalDocument_sale_type_idx`(`saleId`, `type`),
    INDEX `FiscalDocument_status_created_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `Customer_businessId_idx` ON `customer`(`businessId`);

-- CreateIndex
CREATE INDEX `Product_businessId_idx` ON `product`(`businessId`);

-- CreateIndex
CREATE INDEX `Product_supplierId_idx` ON `product`(`supplierId`);

-- CreateIndex
CREATE INDEX `Category_businessId_idx` ON `category`(`businessId`);

-- CreateIndex
CREATE INDEX `Store_businessId_idx` ON `store`(`businessId`);

-- CreateIndex
CREATE UNIQUE INDEX `Shift_activeTerminalId_key` ON `shift`(`activeTerminalId`);

-- CreateIndex
CREATE INDEX `Shift_business_store_idx` ON `shift`(`businessId`, `storeId`);

-- CreateIndex
CREATE UNIQUE INDEX `Sale_clientMutationId_key` ON `sale`(`clientMutationId`);

-- CreateIndex
CREATE INDEX `Sale_business_store_idx` ON `sale`(`businessId`, `storeId`);

-- CreateIndex
CREATE INDEX `Sale_store_status_created_idx` ON `sale`(`storeId`, `status`, `createdAt`);

-- CreateIndex
CREATE INDEX `Sale_customerId_idx` ON `sale`(`customerId`);

-- CreateIndex
CREATE UNIQUE INDEX `Sale_store_folio_key` ON `sale`(`storeId`, `folio`);

-- AddForeignKey
ALTER TABLE `customer` ADD CONSTRAINT `customer_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `customer_fiscal_profile` ADD CONSTRAINT `customer_fiscal_profile_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customer`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `credit_ledger_entry` ADD CONSTRAINT `credit_ledger_entry_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `credit_ledger_entry` ADD CONSTRAINT `credit_ledger_entry_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `credit_ledger_entry` ADD CONSTRAINT `credit_ledger_entry_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `credit_ledger_entry` ADD CONSTRAINT `credit_ledger_entry_appliedSaleId_fkey` FOREIGN KEY (`appliedSaleId`) REFERENCES `sale`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `credit_ledger_entry` ADD CONSTRAINT `credit_ledger_entry_createdByUserId_fkey` FOREIGN KEY (`createdByUserId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_unitId_fkey` FOREIGN KEY (`unitId`) REFERENCES `unit_of_measure`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `product` ADD CONSTRAINT `product_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `supplier`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `store_product` ADD CONSTRAINT `store_product_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `store_product` ADD CONSTRAINT `store_product_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_tier` ADD CONSTRAINT `price_tier_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_tier` ADD CONSTRAINT `price_tier_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `price_tier` ADD CONSTRAINT `price_tier_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `unit_of_measure` ADD CONSTRAINT `unit_of_measure_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `supplier` ADD CONSTRAINT `supplier_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `category` ADD CONSTRAINT `category_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_user` ADD CONSTRAINT `business_user_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `business_user` ADD CONSTRAINT `business_user_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `store` ADD CONSTRAINT `store_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shift` ADD CONSTRAINT `shift_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shift` ADD CONSTRAINT `shift_closedByUserId_fkey` FOREIGN KEY (`closedByUserId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_terminalId_fkey` FOREIGN KEY (`terminalId`) REFERENCES `terminal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shift`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_authorizationId_fkey` FOREIGN KEY (`authorizationId`) REFERENCES `action_authorization`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_saleReturnId_fkey` FOREIGN KEY (`saleReturnId`) REFERENCES `sale_return`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `cash_movement` ADD CONSTRAINT `cash_movement_creditEntryId_fkey` FOREIGN KEY (`creditEntryId`) REFERENCES `credit_ledger_entry`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale` ADD CONSTRAINT `sale_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale` ADD CONSTRAINT `sale_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale` ADD CONSTRAINT `sale_terminalId_fkey` FOREIGN KEY (`terminalId`) REFERENCES `terminal`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale` ADD CONSTRAINT `sale_cancelledByUserId_fkey` FOREIGN KEY (`cancelledByUserId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale` ADD CONSTRAINT `sale_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customer`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_item` ADD CONSTRAINT `sale_item_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_item` ADD CONSTRAINT `sale_item_storeProductId_fkey` FOREIGN KEY (`storeProductId`) REFERENCES `store_product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_item` ADD CONSTRAINT `sale_item_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_payment` ADD CONSTRAINT `sale_payment_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_payment` ADD CONSTRAINT `sale_payment_authorizationId_fkey` FOREIGN KEY (`authorizationId`) REFERENCES `action_authorization`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return` ADD CONSTRAINT `sale_return_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return` ADD CONSTRAINT `sale_return_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return` ADD CONSTRAINT `sale_return_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return` ADD CONSTRAINT `sale_return_cashierUserId_fkey` FOREIGN KEY (`cashierUserId`) REFERENCES `user`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return` ADD CONSTRAINT `sale_return_supervisorUserId_fkey` FOREIGN KEY (`supervisorUserId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return` ADD CONSTRAINT `sale_return_authorizationId_fkey` FOREIGN KEY (`authorizationId`) REFERENCES `action_authorization`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return_item` ADD CONSTRAINT `sale_return_item_saleReturnId_fkey` FOREIGN KEY (`saleReturnId`) REFERENCES `sale_return`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return_item` ADD CONSTRAINT `sale_return_item_saleItemId_fkey` FOREIGN KEY (`saleItemId`) REFERENCES `sale_item`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sale_return_item` ADD CONSTRAINT `sale_return_item_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movement` ADD CONSTRAINT `inventory_movement_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movement` ADD CONSTRAINT `inventory_movement_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movement` ADD CONSTRAINT `inventory_movement_storeProductId_fkey` FOREIGN KEY (`storeProductId`) REFERENCES `store_product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movement` ADD CONSTRAINT `inventory_movement_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movement` ADD CONSTRAINT `inventory_movement_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movement` ADD CONSTRAINT `inventory_movement_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shift`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movement` ADD CONSTRAINT `inventory_movement_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `inventory_movement` ADD CONSTRAINT `inventory_movement_saleReturnId_fkey` FOREIGN KEY (`saleReturnId`) REFERENCES `sale_return`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscal_document` ADD CONSTRAINT `fiscal_document_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscal_document` ADD CONSTRAINT `fiscal_document_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscal_document` ADD CONSTRAINT `fiscal_document_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscal_document` ADD CONSTRAINT `fiscal_document_saleReturnId_fkey` FOREIGN KEY (`saleReturnId`) REFERENCES `sale_return`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `fiscal_document` ADD CONSTRAINT `fiscal_document_relatedDocumentId_fkey` FOREIGN KEY (`relatedDocumentId`) REFERENCES `fiscal_document`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

