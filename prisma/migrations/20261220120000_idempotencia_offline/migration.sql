-- AlterTable
ALTER TABLE `credit_ledger_entry` ADD COLUMN `clientMutationId` VARCHAR(80) NULL;

-- AlterTable
ALTER TABLE `cash_movement` ADD COLUMN `clientMutationId` VARCHAR(80) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `credit_ledger_entry_clientMutationId_key` ON `credit_ledger_entry`(`clientMutationId`);

-- CreateIndex
CREATE UNIQUE INDEX `cash_movement_clientMutationId_key` ON `cash_movement`(`clientMutationId`);

