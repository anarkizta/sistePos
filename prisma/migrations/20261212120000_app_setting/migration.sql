-- CreateTable
CREATE TABLE `app_setting` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `key` VARCHAR(120) NOT NULL,
    `value` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `AppSetting_key_key`(`key`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Valor inicial: los movimientos de caja no exigen autorización de supervisor por defecto.
INSERT INTO `app_setting` (`key`, `value`)
VALUES ('caja.movimiento.requiere_autorizacion', 'false');
