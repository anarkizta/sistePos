-- MySQL dump 10.13  Distrib 8.0.45, for Win64 (x86_64)
--
-- Host: localhost    Database: sistepos
-- ------------------------------------------------------
-- Server version	8.0.45

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `_prisma_migrations`
--

DROP TABLE IF EXISTS `_prisma_migrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `_prisma_migrations` (
  `id` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `checksum` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `finished_at` datetime(3) DEFAULT NULL,
  `migration_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `logs` text COLLATE utf8mb4_unicode_ci,
  `rolled_back_at` datetime(3) DEFAULT NULL,
  `started_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `applied_steps_count` int unsigned NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `_prisma_migrations`
--

LOCK TABLES `_prisma_migrations` WRITE;
/*!40000 ALTER TABLE `_prisma_migrations` DISABLE KEYS */;
INSERT INTO `_prisma_migrations` VALUES ('0f73f215-d933-41db-98bc-0a3f8ee23315','11a004cd62a76f634f3496cb04089e0b16d9dc62c6e740bca459005d02783315','2026-04-16 03:50:44.090','20260416035043_categories',NULL,NULL,'2026-04-16 03:50:43.838',1),('3d4e3aa2-d345-427b-8880-d2fee1f48459','cac8b8686863a1e5bd030838cfeb60abd2a5bd6ede8fe066848d4f3fbf1038d4','2026-12-12 01:40:39.325','20261211121000_pos_core_schema',NULL,NULL,'2026-12-12 01:40:30.484',1),('40e4f3ce-b6c6-4875-819a-1371b4ea1fa9','f2b8e01bd8356935ee3a790d334329198209a7af727282871588d53fc8df0d2d','2026-03-21 02:22:36.962','20260321022236_sale_and_arqueo',NULL,NULL,'2026-03-21 02:22:36.721',1),('4c9d0bf6-d99f-4289-8f2b-c4288e45af00','4c9a1e6951219fd4cb245bc8dd52aa6d35db7d1623ded515ea6846c3d4563f62','2026-12-12 23:00:50.792','20261212120000_app_setting',NULL,NULL,'2026-12-12 23:00:50.681',1),('50165096-f868-4edd-802b-ec423aa104f2','72c7611c35657de4cdc3e8739fca40f671809d1250c0a446df2caa4fe2fd9e01','2026-03-21 00:46:07.993','20260321004607_user_locked_until',NULL,NULL,'2026-03-21 00:46:07.723',1),('63f0855d-8baf-4d11-84fd-45b503ffb40e','c1ddc45cab2ae787871fe1199f8e29f2eb8b45e92e77cea56c3a72f642de5307','2026-03-19 04:09:21.086','20260319040913_security_access_audit',NULL,NULL,'2026-03-19 04:09:13.933',1),('670b61f1-f9ab-477a-8ff0-23d108ff9f0a','4881d6f087cc3e4063facdc5db1e5c61762f0420605f4afdd3cb3bdc97f1d94f','2026-03-18 01:40:19.448','20260318014019_init',NULL,NULL,'2026-03-18 01:40:19.355',1),('6a8d4774-2cd2-472c-9241-f171fa371651','1d26b60effb3a18e33f382b70986ce3724447f99b3678b10d7da843dc5bbbd48','2026-03-21 01:22:48.062','20260321012247_auth_session_shift',NULL,NULL,'2026-03-21 01:22:47.717',1),('7979cf0c-d8fc-4a6e-8138-4786d9be49e8','172c4ba1f4bca3d8b3bfd10193de44168d3a195ed86a6df1c11e04a12c72b23e','2026-03-21 02:22:32.773','20260321020720_shift_opening_denominations',NULL,NULL,'2026-03-21 02:22:32.650',1),('b7bad7d1-c544-459f-9353-fc9dc25a5f39','4c3ad061da26dfad88f049a7fffc061ed4d6b4dcd63bcf518952e002026b4732','2026-03-19 04:31:19.064','20260319043118_authorization_usage',NULL,NULL,'2026-03-19 04:31:18.846',1);
/*!40000 ALTER TABLE `_prisma_migrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `action_authorization`
--

DROP TABLE IF EXISTS `action_authorization`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `action_authorization` (
  `id` int NOT NULL AUTO_INCREMENT,
  `requestedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `requestedByUserId` int NOT NULL,
  `shiftId` int DEFAULT NULL,
  `permissionCode` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `contextJson` json DEFAULT NULL,
  `status` enum('PENDING','APPROVED','REJECTED','EXPIRED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `authorizedAt` datetime(3) DEFAULT NULL,
  `authorizedByUserId` int DEFAULT NULL,
  `usedAction` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `usedAt` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ActionAuthorization_requestedByUserId_requestedAt_idx` (`requestedByUserId`,`requestedAt`),
  KEY `ActionAuthorization_status_requestedAt_idx` (`status`,`requestedAt`),
  KEY `ActionAuthorization_shiftId_idx` (`shiftId`),
  KEY `action_authorization_authorizedByUserId_fkey` (`authorizedByUserId`),
  CONSTRAINT `action_authorization_authorizedByUserId_fkey` FOREIGN KEY (`authorizedByUserId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `action_authorization_requestedByUserId_fkey` FOREIGN KEY (`requestedByUserId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `action_authorization_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shift` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `action_authorization`
--

LOCK TABLES `action_authorization` WRITE;
/*!40000 ALTER TABLE `action_authorization` DISABLE KEYS */;
/*!40000 ALTER TABLE `action_authorization` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `app_setting`
--

DROP TABLE IF EXISTS `app_setting`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `app_setting` (
  `id` int NOT NULL AUTO_INCREMENT,
  `key` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `value` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `AppSetting_key_key` (`key`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `app_setting`
--

LOCK TABLES `app_setting` WRITE;
/*!40000 ALTER TABLE `app_setting` DISABLE KEYS */;
INSERT INTO `app_setting` VALUES (1,'caja.movimiento.requiere_autorizacion','false');
/*!40000 ALTER TABLE `app_setting` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `audit_event`
--

DROP TABLE IF EXISTS `audit_event`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_event` (
  `id` int NOT NULL AUTO_INCREMENT,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `result` enum('SUCCESS','FAIL') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'SUCCESS',
  `actorUserId` int NOT NULL,
  `shiftId` int DEFAULT NULL,
  `impersonatorUserId` int DEFAULT NULL,
  `action` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entityType` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `entityId` int DEFAULT NULL,
  `message` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `dataJson` json DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `AuditEvent_actorUserId_createdAt_idx` (`actorUserId`,`createdAt`),
  KEY `AuditEvent_shiftId_createdAt_idx` (`shiftId`,`createdAt`),
  KEY `AuditEvent_action_createdAt_idx` (`action`,`createdAt`),
  KEY `AuditEvent_entityType_entityId_idx` (`entityType`,`entityId`),
  KEY `audit_event_impersonatorUserId_fkey` (`impersonatorUserId`),
  CONSTRAINT `audit_event_actorUserId_fkey` FOREIGN KEY (`actorUserId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `audit_event_impersonatorUserId_fkey` FOREIGN KEY (`impersonatorUserId`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `audit_event_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shift` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=47 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `audit_event`
--

LOCK TABLES `audit_event` WRITE;
/*!40000 ALTER TABLE `audit_event` DISABLE KEYS */;
INSERT INTO `audit_event` VALUES (1,'2026-03-21 01:35:55.977','SUCCESS',1,NULL,NULL,'sesion_iniciar','auth_session',1,'Inicio de sesion: administrador','{\"shiftId\": null, \"storeId\": null, \"expiresAt\": \"2026-03-21T11:35:54.089Z\", \"sessionId\": 1, \"terminalId\": null}'),(2,'2026-03-21 01:41:06.676','SUCCESS',1,NULL,NULL,'sesion_contexto_actualizar','auth_session',1,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": null, \"storeId\": 1, \"terminalId\": 1}'),(3,'2026-03-21 01:41:35.910','SUCCESS',1,NULL,NULL,'sesion_contexto_actualizar','auth_session',1,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": null, \"storeId\": 1, \"terminalId\": 1}'),(4,'2026-03-21 01:41:52.813','SUCCESS',1,NULL,NULL,'sesion_cerrar','auth_session',1,'Cierre de sesion voluntario sessionId=1','{\"sessionId\": 1}'),(5,'2026-03-21 01:42:15.510','SUCCESS',1,NULL,NULL,'sesion_iniciar','auth_session',2,'Inicio de sesion: administrador','{\"shiftId\": null, \"storeId\": 1, \"expiresAt\": \"2026-03-21T11:42:15.097Z\", \"sessionId\": 2, \"terminalId\": 1}'),(6,'2026-03-21 01:42:37.909','SUCCESS',1,NULL,NULL,'sesion_contexto_actualizar','auth_session',2,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": null, \"storeId\": 1, \"terminalId\": 1}'),(7,'2026-03-21 01:42:45.793','SUCCESS',1,1,NULL,'turno_abrir','shift',1,'Apertura turno id=1 caja terminalId=1','{\"storeId\": 1, \"terminalId\": 1, \"openingCashAmount\": \"10000\"}'),(8,'2026-03-21 01:43:12.575','SUCCESS',1,1,NULL,'sesion_contexto_actualizar','auth_session',2,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": 1, \"storeId\": 1, \"terminalId\": 1}'),(9,'2026-03-21 01:43:18.772','SUCCESS',1,1,NULL,'turno_cerrar','shift',1,'Cierre turno id=1 diferencia_efectivo=-10000.00','{\"difference\": \"-10000\", \"closedByUserId\": 1, \"supervisorClose\": false, \"shiftOwnerUserId\": 1, \"closingCashAmount\": \"0\", \"openingCashAmount\": \"10000\"}'),(10,'2026-03-21 01:51:22.547','SUCCESS',1,NULL,NULL,'sesion_contexto_actualizar','auth_session',2,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": null, \"storeId\": 1, \"terminalId\": 1}'),(11,'2026-03-21 01:53:13.044','SUCCESS',1,NULL,NULL,'usuario_crear','user',2,'Usuario creado: Cajerao_test','{\"roleIds\": [2], \"isActive\": true, \"username\": \"Cajerao_test\", \"displayName\": \"Prueba Ventas\", \"credentialType\": \"PIN\"}'),(12,'2026-03-21 01:54:17.353','SUCCESS',1,NULL,NULL,'usuario_crear','user',3,'Usuario creado: Super_test','{\"roleIds\": [3], \"isActive\": true, \"username\": \"Super_test\", \"displayName\": \"Prueba Supervisor\", \"credentialType\": \"PIN\"}'),(13,'2026-03-21 01:54:26.713','SUCCESS',1,NULL,NULL,'usuario_editar','user',2,'Usuario actualizado id=2','{\"after\": {\"roleIds\": \"2\", \"isActive\": false, \"displayName\": \"Prueba Ventas\", \"credentialType\": \"PIN\"}, \"before\": {\"roleIds\": \"2\", \"isActive\": true, \"displayName\": \"Prueba Ventas\", \"credentialType\": \"PIN\"}}'),(14,'2026-03-21 01:54:54.212','SUCCESS',1,NULL,NULL,'usuario_crear','user',4,'Usuario creado: Cajero_test','{\"roleIds\": [2], \"isActive\": true, \"username\": \"Cajero_test\", \"displayName\": \"Cajero Prueba\", \"credentialType\": \"PIN\"}'),(15,'2026-03-21 01:54:57.628','SUCCESS',1,NULL,NULL,'sesion_contexto_actualizar','auth_session',2,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": null, \"storeId\": 1, \"terminalId\": 1}'),(16,'2026-03-21 01:55:23.553','SUCCESS',1,NULL,NULL,'sesion_cerrar','auth_session',2,'Cierre de sesion voluntario sessionId=2','{\"sessionId\": 2}'),(17,'2026-03-21 01:55:44.332','SUCCESS',3,NULL,NULL,'sesion_iniciar','auth_session',3,'Inicio de sesion: Super_test','{\"shiftId\": null, \"storeId\": 1, \"expiresAt\": \"2026-03-21T11:55:43.922Z\", \"sessionId\": 3, \"terminalId\": 1}'),(18,'2026-03-21 01:55:55.685','SUCCESS',3,NULL,NULL,'sesion_contexto_actualizar','auth_session',3,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": null, \"storeId\": 1, \"terminalId\": 1}'),(19,'2026-03-21 01:56:19.260','SUCCESS',3,NULL,NULL,'cliente_eliminar','customer',1,'Eliminacion cliente id=1 nombre=Cliente Prueba','{\"deleted\": {\"rut\": \"12.345.678-9\", \"name\": \"Cliente Prueba\", \"email\": null, \"phone\": \"+56911112222\", \"credit\": \"1000\"}}'),(20,'2026-03-21 01:56:22.018','SUCCESS',3,NULL,NULL,'cliente_eliminar','customer',7,'Eliminacion cliente id=7 nombre=Mauricio Anasco','{\"deleted\": {\"rut\": \"184748657\", \"name\": \"Mauricio Anasco\", \"email\": null, \"phone\": \"+56965318110\", \"credit\": \"100000\"}}'),(21,'2026-03-21 02:27:43.272','SUCCESS',3,NULL,NULL,'sesion_contexto_actualizar','auth_session',3,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": null, \"storeId\": 1, \"terminalId\": 1}'),(22,'2026-03-21 02:27:57.245','SUCCESS',3,NULL,NULL,'sesion_cerrar','auth_session',3,'Cierre de sesion voluntario sessionId=3','{\"sessionId\": 3}'),(23,'2026-03-21 02:28:27.747','SUCCESS',1,NULL,NULL,'sesion_iniciar','auth_session',4,'Inicio de sesion: administrador','{\"shiftId\": null, \"storeId\": 1, \"expiresAt\": \"2026-03-21T12:28:27.340Z\", \"sessionId\": 4, \"terminalId\": 1}'),(24,'2026-03-21 02:28:34.117','SUCCESS',1,NULL,NULL,'sesion_contexto_actualizar','auth_session',4,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": null, \"storeId\": 1, \"terminalId\": 1}'),(25,'2026-03-21 02:34:30.933','SUCCESS',1,2,NULL,'turno_abrir','shift',2,'Apertura turno id=2 caja terminalId=1','{\"storeId\": 1, \"terminalId\": 1, \"openingMode\": \"denominations\", \"openingCashAmount\": \"100000\", \"openingDenominations\": {\"10\": 0, \"50\": 0, \"100\": 25, \"500\": 5, \"1000\": 13, \"2000\": 6, \"5000\": 4, \"10000\": 3, \"20000\": 1}}'),(26,'2026-03-21 02:35:02.478','SUCCESS',1,2,NULL,'sesion_contexto_actualizar','auth_session',4,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": 2, \"storeId\": 1, \"terminalId\": 1}'),(27,'2026-03-21 02:35:29.706','SUCCESS',1,2,NULL,'sesion_contexto_actualizar','auth_session',4,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": 2, \"storeId\": 1, \"terminalId\": 1}'),(28,'2026-03-21 02:36:15.396','SUCCESS',1,2,NULL,'sesion_contexto_actualizar','auth_session',4,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": 2, \"storeId\": 1, \"terminalId\": 1}'),(29,'2026-03-21 02:36:51.564','SUCCESS',1,NULL,NULL,'producto_crear','product',4,'Alta de producto id=4','{\"name\": \"Jamon Pierna San Jorge\", \"price\": \"2000\", \"stock\": 5, \"barcode\": \"29388484839\"}'),(30,'2026-03-21 02:37:15.016','SUCCESS',1,NULL,NULL,'producto_crear','product',5,'Alta de producto id=5','{\"name\": \"Chocolate Costa\", \"price\": \"3000\", \"stock\": 8, \"barcode\": \"8384474747\"}'),(31,'2026-03-21 02:37:50.351','SUCCESS',1,NULL,NULL,'producto_crear','product',6,'Alta de producto id=6','{\"name\": \"Ramitas Evercrist\", \"price\": \"3500\", \"stock\": 5, \"barcode\": \"129399494\"}'),(32,'2026-03-21 02:38:12.992','SUCCESS',1,NULL,NULL,'producto_crear','product',7,'Alta de producto id=7','{\"name\": \"Papas Frias Lays\", \"price\": \"3000\", \"stock\": 7, \"barcode\": \"238848489\"}'),(33,'2026-03-21 02:38:28.506','SUCCESS',1,2,NULL,'sesion_contexto_actualizar','auth_session',4,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": 2, \"storeId\": 1, \"terminalId\": 1}'),(34,'2026-03-21 02:38:53.520','SUCCESS',1,NULL,NULL,'producto_crear','product',8,'Alta de producto id=8','{\"name\": \"Chocolitos\", \"price\": \"4000\", \"stock\": 4, \"barcode\": \"299388484892\"}'),(35,'2026-03-21 02:39:30.015','SUCCESS',1,NULL,NULL,'producto_crear','product',9,'Alta de producto id=9','{\"name\": \"Hamburguesas 150 grs\", \"price\": \"1000\", \"stock\": 10, \"barcode\": \"9283844747\"}'),(36,'2026-03-21 02:39:56.845','SUCCESS',1,NULL,NULL,'producto_crear','product',10,'Alta de producto id=10','{\"name\": \"Queso Laminado Gauda\", \"price\": \"5000\", \"stock\": 100, \"barcode\": \"92388474738339\"}'),(37,'2026-03-21 02:40:25.366','SUCCESS',1,2,NULL,'sesion_contexto_actualizar','auth_session',4,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": 2, \"storeId\": 1, \"terminalId\": 1}'),(38,'2026-04-16 03:30:07.475','SUCCESS',4,NULL,NULL,'sesion_iniciar','auth_session',5,'Inicio de sesion: Cajero_test','{\"shiftId\": null, \"storeId\": null, \"expiresAt\": \"2026-04-16T13:30:06.369Z\", \"sessionId\": 5, \"terminalId\": null}'),(39,'2026-04-16 03:30:18.017','SUCCESS',4,NULL,NULL,'sesion_cerrar','auth_session',5,'Cierre de sesion voluntario sessionId=5','{\"sessionId\": 5}'),(40,'2026-04-16 03:31:22.329','SUCCESS',1,NULL,NULL,'sesion_iniciar','auth_session',6,'Inicio de sesion: administrador','{\"shiftId\": null, \"storeId\": null, \"expiresAt\": \"2026-04-16T13:31:21.104Z\", \"sessionId\": 6, \"terminalId\": null}'),(41,'2026-04-16 03:31:32.488','SUCCESS',1,2,NULL,'sesion_contexto_actualizar','auth_session',6,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": 2, \"storeId\": 1, \"terminalId\": 1}'),(42,'2026-04-16 03:32:39.044','SUCCESS',1,NULL,NULL,'usuario_editar','user',4,'Usuario actualizado id=4','{\"after\": {\"roleIds\": \"2\", \"isActive\": false, \"displayName\": \"Cajero Prueba\", \"credentialType\": \"PIN\"}, \"before\": {\"roleIds\": \"2\", \"isActive\": true, \"displayName\": \"Cajero Prueba\", \"credentialType\": \"PIN\"}}'),(43,'2026-04-16 03:32:48.753','SUCCESS',1,NULL,NULL,'usuario_editar','user',3,'Usuario actualizado id=3','{\"after\": {\"roleIds\": \"3\", \"isActive\": false, \"displayName\": \"Prueba Supervisor\", \"credentialType\": \"PIN\"}, \"before\": {\"roleIds\": \"3\", \"isActive\": true, \"displayName\": \"Prueba Supervisor\", \"credentialType\": \"PIN\"}}'),(44,'2026-04-16 03:33:21.701','SUCCESS',1,NULL,NULL,'usuario_crear','user',5,'Usuario creado: Cajera1','{\"roleIds\": [2], \"isActive\": true, \"username\": \"Cajera1\", \"displayName\": \"CajeroUNO\", \"credentialType\": \"PIN\"}'),(45,'2026-04-16 03:34:05.230','SUCCESS',1,NULL,NULL,'usuario_crear','user',6,'Usuario creado: Supervisor1','{\"roleIds\": [3], \"isActive\": true, \"username\": \"Supervisor1\", \"displayName\": \"Super1\", \"credentialType\": \"PIN\"}'),(46,'2026-04-16 03:44:18.279','SUCCESS',1,2,NULL,'sesion_contexto_actualizar','auth_session',6,'Contexto sesion: storeId=1 terminalId=1','{\"shiftId\": 2, \"storeId\": 1, \"terminalId\": 1}');
/*!40000 ALTER TABLE `audit_event` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `audit_event_field`
--

DROP TABLE IF EXISTS `audit_event_field`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_event_field` (
  `id` int NOT NULL AUTO_INCREMENT,
  `auditEventId` int NOT NULL,
  `fieldPath` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `oldValue` text COLLATE utf8mb4_unicode_ci,
  `newValue` text COLLATE utf8mb4_unicode_ci,
  PRIMARY KEY (`id`),
  KEY `AuditEventField_auditEventId_idx` (`auditEventId`),
  CONSTRAINT `audit_event_field_auditEventId_fkey` FOREIGN KEY (`auditEventId`) REFERENCES `audit_event` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=49 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `audit_event_field`
--

LOCK TABLES `audit_event_field` WRITE;
/*!40000 ALTER TABLE `audit_event_field` DISABLE KEYS */;
INSERT INTO `audit_event_field` VALUES (1,7,'shift.openingCashAmount',NULL,'10000'),(2,9,'shift.status','OPEN','CLOSED'),(3,9,'shift.closingCashAmount',NULL,'0'),(4,13,'user.isActive','true','false'),(5,19,'customer.name','Cliente Prueba',NULL),(6,19,'customer.rut','12.345.678-9',NULL),(7,19,'customer.credit','1000',NULL),(8,20,'customer.name','Mauricio Anasco',NULL),(9,20,'customer.rut','184748657',NULL),(10,20,'customer.credit','100000',NULL),(11,25,'shift.openingCashAmount',NULL,'100000'),(12,29,'product.name',NULL,'Jamon Pierna San Jorge'),(13,29,'product.barcode',NULL,'29388484839'),(14,29,'product.description',NULL,NULL),(15,29,'product.price',NULL,'2000'),(16,29,'product.stock',NULL,'5'),(17,30,'product.name',NULL,'Chocolate Costa'),(18,30,'product.barcode',NULL,'8384474747'),(19,30,'product.description',NULL,NULL),(20,30,'product.price',NULL,'3000'),(21,30,'product.stock',NULL,'8'),(22,31,'product.name',NULL,'Ramitas Evercrist'),(23,31,'product.barcode',NULL,'129399494'),(24,31,'product.description',NULL,NULL),(25,31,'product.price',NULL,'3500'),(26,31,'product.stock',NULL,'5'),(27,32,'product.name',NULL,'Papas Frias Lays'),(28,32,'product.barcode',NULL,'238848489'),(29,32,'product.description',NULL,NULL),(30,32,'product.price',NULL,'3000'),(31,32,'product.stock',NULL,'7'),(32,34,'product.name',NULL,'Chocolitos'),(33,34,'product.barcode',NULL,'299388484892'),(34,34,'product.description',NULL,NULL),(35,34,'product.price',NULL,'4000'),(36,34,'product.stock',NULL,'4'),(37,35,'product.name',NULL,'Hamburguesas 150 grs'),(38,35,'product.barcode',NULL,'9283844747'),(39,35,'product.description',NULL,NULL),(40,35,'product.price',NULL,'1000'),(41,35,'product.stock',NULL,'10'),(42,36,'product.name',NULL,'Queso Laminado Gauda'),(43,36,'product.barcode',NULL,'92388474738339'),(44,36,'product.description',NULL,NULL),(45,36,'product.price',NULL,'5000'),(46,36,'product.stock',NULL,'100'),(47,42,'user.isActive','true','false'),(48,43,'user.isActive','true','false');
/*!40000 ALTER TABLE `audit_event_field` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `auth_session`
--

DROP TABLE IF EXISTS `auth_session`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `auth_session` (
  `id` int NOT NULL AUTO_INCREMENT,
  `userId` int NOT NULL,
  `storeId` int DEFAULT NULL,
  `terminalId` int DEFAULT NULL,
  `startedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expiresAt` datetime(3) NOT NULL,
  `endedAt` datetime(3) DEFAULT NULL,
  `endReason` enum('LOGOUT','TIMEOUT','FORCED') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `shiftId` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `AuthSession_userId_startedAt_idx` (`userId`,`startedAt`),
  KEY `AuthSession_expiresAt_idx` (`expiresAt`),
  KEY `AuthSession_terminalId_idx` (`terminalId`),
  KEY `auth_session_storeId_fkey` (`storeId`),
  KEY `AuthSession_shiftId_idx` (`shiftId`),
  CONSTRAINT `auth_session_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shift` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `auth_session_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `auth_session_terminalId_fkey` FOREIGN KEY (`terminalId`) REFERENCES `terminal` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `auth_session_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `auth_session`
--

LOCK TABLES `auth_session` WRITE;
/*!40000 ALTER TABLE `auth_session` DISABLE KEYS */;
INSERT INTO `auth_session` VALUES (1,1,1,1,'2026-03-21 01:35:54.089','2026-03-21 11:35:54.089','2026-03-21 01:41:52.789','LOGOUT',NULL),(2,1,1,1,'2026-03-21 01:42:15.097','2026-03-21 11:42:15.097','2026-03-21 01:55:23.535','LOGOUT',NULL),(3,3,1,1,'2026-03-21 01:55:43.922','2026-03-21 11:55:43.922','2026-03-21 02:27:57.219','LOGOUT',NULL),(4,1,1,1,'2026-03-21 02:28:27.340','2026-03-21 12:28:27.340',NULL,NULL,2),(5,4,NULL,NULL,'2026-04-16 03:30:06.369','2026-04-16 13:30:06.369','2026-04-16 03:30:17.676','LOGOUT',NULL),(6,1,1,1,'2026-04-16 03:31:21.104','2026-04-16 13:31:21.104',NULL,NULL,2);
/*!40000 ALTER TABLE `auth_session` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `business`
--

DROP TABLE IF EXISTS `business`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `business` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Business_code_key` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `business`
--

LOCK TABLES `business` WRITE;
/*!40000 ALTER TABLE `business` DISABLE KEYS */;
/*!40000 ALTER TABLE `business` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `business_user`
--

DROP TABLE IF EXISTS `business_user`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `business_user` (
  `businessId` int NOT NULL,
  `userId` int NOT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`businessId`,`userId`),
  KEY `BusinessUser_userId_idx` (`userId`),
  CONSTRAINT `business_user_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `business_user_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `business_user`
--

LOCK TABLES `business_user` WRITE;
/*!40000 ALTER TABLE `business_user` DISABLE KEYS */;
/*!40000 ALTER TABLE `business_user` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `cash_movement`
--

DROP TABLE IF EXISTS `cash_movement`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `cash_movement` (
  `id` int NOT NULL AUTO_INCREMENT,
  `businessId` int DEFAULT NULL,
  `storeId` int NOT NULL,
  `terminalId` int DEFAULT NULL,
  `shiftId` int DEFAULT NULL,
  `userId` int NOT NULL,
  `type` enum('ENTRADA','SALIDA') COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `reason` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `authorizationId` int DEFAULT NULL,
  `saleId` int DEFAULT NULL,
  `saleReturnId` int DEFAULT NULL,
  `creditEntryId` int DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `CashMovement_shift_created_idx` (`shiftId`,`createdAt`),
  KEY `CashMovement_store_created_idx` (`storeId`,`createdAt`),
  KEY `cash_movement_businessId_fkey` (`businessId`),
  KEY `cash_movement_terminalId_fkey` (`terminalId`),
  KEY `cash_movement_userId_fkey` (`userId`),
  KEY `cash_movement_authorizationId_fkey` (`authorizationId`),
  KEY `cash_movement_saleId_fkey` (`saleId`),
  KEY `cash_movement_saleReturnId_fkey` (`saleReturnId`),
  KEY `cash_movement_creditEntryId_fkey` (`creditEntryId`),
  CONSTRAINT `cash_movement_authorizationId_fkey` FOREIGN KEY (`authorizationId`) REFERENCES `action_authorization` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `cash_movement_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `cash_movement_creditEntryId_fkey` FOREIGN KEY (`creditEntryId`) REFERENCES `credit_ledger_entry` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `cash_movement_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `cash_movement_saleReturnId_fkey` FOREIGN KEY (`saleReturnId`) REFERENCES `sale_return` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `cash_movement_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shift` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `cash_movement_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `cash_movement_terminalId_fkey` FOREIGN KEY (`terminalId`) REFERENCES `terminal` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `cash_movement_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `cash_movement`
--

LOCK TABLES `cash_movement` WRITE;
/*!40000 ALTER TABLE `cash_movement` DISABLE KEYS */;
/*!40000 ALTER TABLE `cash_movement` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `category`
--

DROP TABLE IF EXISTS `category`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `category` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  `businessId` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Category_code_key` (`code`),
  KEY `Category_businessId_idx` (`businessId`),
  CONSTRAINT `category_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `category`
--

LOCK TABLES `category` WRITE;
/*!40000 ALTER TABLE `category` DISABLE KEYS */;
/*!40000 ALTER TABLE `category` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `credit_ledger_entry`
--

DROP TABLE IF EXISTS `credit_ledger_entry`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `credit_ledger_entry` (
  `id` int NOT NULL AUTO_INCREMENT,
  `businessId` int DEFAULT NULL,
  `customerId` int NOT NULL,
  `type` enum('CARGO','ABONO','AJUSTE','REVERSA') COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `balanceAfter` decimal(12,2) NOT NULL,
  `saleId` int DEFAULT NULL,
  `appliedSaleId` int DEFAULT NULL,
  `createdByUserId` int DEFAULT NULL,
  `notes` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `CreditLedgerEntry_customer_created_idx` (`customerId`,`createdAt`),
  KEY `CreditLedgerEntry_business_customer_idx` (`businessId`,`customerId`),
  KEY `credit_ledger_entry_saleId_fkey` (`saleId`),
  KEY `credit_ledger_entry_appliedSaleId_fkey` (`appliedSaleId`),
  KEY `credit_ledger_entry_createdByUserId_fkey` (`createdByUserId`),
  CONSTRAINT `credit_ledger_entry_appliedSaleId_fkey` FOREIGN KEY (`appliedSaleId`) REFERENCES `sale` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `credit_ledger_entry_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `credit_ledger_entry_createdByUserId_fkey` FOREIGN KEY (`createdByUserId`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `credit_ledger_entry_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customer` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `credit_ledger_entry_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `credit_ledger_entry`
--

LOCK TABLES `credit_ledger_entry` WRITE;
/*!40000 ALTER TABLE `credit_ledger_entry` DISABLE KEYS */;
/*!40000 ALTER TABLE `credit_ledger_entry` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customer`
--

DROP TABLE IF EXISTS `customer`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer` (
  `id` int NOT NULL AUTO_INCREMENT,
  `rut` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `credit` decimal(10,2) NOT NULL DEFAULT '0.00',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `businessId` int DEFAULT NULL,
  `creditLimit` decimal(12,2) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Customer_rut_key` (`rut`),
  KEY `Customer_businessId_idx` (`businessId`),
  CONSTRAINT `customer_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customer`
--

LOCK TABLES `customer` WRITE;
/*!40000 ALTER TABLE `customer` DISABLE KEYS */;
/*!40000 ALTER TABLE `customer` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `customer_fiscal_profile`
--

DROP TABLE IF EXISTS `customer_fiscal_profile`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `customer_fiscal_profile` (
  `id` int NOT NULL AUTO_INCREMENT,
  `customerId` int NOT NULL,
  `rut` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `legalName` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `businessSector` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `commune` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `city` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `CustomerFiscalProfile_customerId_key` (`customerId`),
  CONSTRAINT `customer_fiscal_profile_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customer` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `customer_fiscal_profile`
--

LOCK TABLES `customer_fiscal_profile` WRITE;
/*!40000 ALTER TABLE `customer_fiscal_profile` DISABLE KEYS */;
/*!40000 ALTER TABLE `customer_fiscal_profile` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `fiscal_document`
--

DROP TABLE IF EXISTS `fiscal_document`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `fiscal_document` (
  `id` int NOT NULL AUTO_INCREMENT,
  `businessId` int DEFAULT NULL,
  `storeId` int DEFAULT NULL,
  `saleId` int DEFAULT NULL,
  `saleReturnId` int DEFAULT NULL,
  `relatedDocumentId` int DEFAULT NULL,
  `type` enum('BOLETA','FACTURA','NOTA_CREDITO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('PENDING','ISSUED','REJECTED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `folioSii` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `receiverRut` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `receiverName` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `subtotalNet` decimal(12,2) NOT NULL DEFAULT '0.00',
  `exemptAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `taxAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `totalAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `xmlContent` text COLLATE utf8mb4_unicode_ci,
  `pdfUrl` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `issuedAt` datetime(3) DEFAULT NULL,
  `cancelledAt` datetime(3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FiscalDocument_sale_type_idx` (`saleId`,`type`),
  KEY `FiscalDocument_status_created_idx` (`status`,`createdAt`),
  KEY `fiscal_document_businessId_fkey` (`businessId`),
  KEY `fiscal_document_storeId_fkey` (`storeId`),
  KEY `fiscal_document_saleReturnId_fkey` (`saleReturnId`),
  KEY `fiscal_document_relatedDocumentId_fkey` (`relatedDocumentId`),
  CONSTRAINT `fiscal_document_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fiscal_document_relatedDocumentId_fkey` FOREIGN KEY (`relatedDocumentId`) REFERENCES `fiscal_document` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fiscal_document_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fiscal_document_saleReturnId_fkey` FOREIGN KEY (`saleReturnId`) REFERENCES `sale_return` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fiscal_document_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `fiscal_document`
--

LOCK TABLES `fiscal_document` WRITE;
/*!40000 ALTER TABLE `fiscal_document` DISABLE KEYS */;
/*!40000 ALTER TABLE `fiscal_document` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `inventory_movement`
--

DROP TABLE IF EXISTS `inventory_movement`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `inventory_movement` (
  `id` int NOT NULL AUTO_INCREMENT,
  `businessId` int DEFAULT NULL,
  `storeId` int NOT NULL,
  `storeProductId` int DEFAULT NULL,
  `productId` int DEFAULT NULL,
  `type` enum('COMPRA','VENTA','DEVOLUCION','AJUSTE','MERMA','TRASPASO_ENTRADA','TRASPASO_SALIDA','APERTURA') COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` decimal(14,3) NOT NULL,
  `stockBefore` decimal(14,3) NOT NULL,
  `stockAfter` decimal(14,3) NOT NULL,
  `unitCost` decimal(12,2) NOT NULL DEFAULT '0.00',
  `referenceType` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `referenceId` int DEFAULT NULL,
  `userId` int DEFAULT NULL,
  `shiftId` int DEFAULT NULL,
  `saleId` int DEFAULT NULL,
  `saleReturnId` int DEFAULT NULL,
  `notes` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `InventoryMovement_store_product_created_idx` (`storeId`,`productId`,`createdAt`),
  KEY `InventoryMovement_storeProduct_created_idx` (`storeProductId`,`createdAt`),
  KEY `InventoryMovement_reference_idx` (`referenceType`,`referenceId`),
  KEY `inventory_movement_businessId_fkey` (`businessId`),
  KEY `inventory_movement_productId_fkey` (`productId`),
  KEY `inventory_movement_userId_fkey` (`userId`),
  KEY `inventory_movement_shiftId_fkey` (`shiftId`),
  KEY `inventory_movement_saleId_fkey` (`saleId`),
  KEY `inventory_movement_saleReturnId_fkey` (`saleReturnId`),
  CONSTRAINT `inventory_movement_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `inventory_movement_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `inventory_movement_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `inventory_movement_saleReturnId_fkey` FOREIGN KEY (`saleReturnId`) REFERENCES `sale_return` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `inventory_movement_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shift` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `inventory_movement_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `inventory_movement_storeProductId_fkey` FOREIGN KEY (`storeProductId`) REFERENCES `store_product` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `inventory_movement_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `inventory_movement`
--

LOCK TABLES `inventory_movement` WRITE;
/*!40000 ALTER TABLE `inventory_movement` DISABLE KEYS */;
/*!40000 ALTER TABLE `inventory_movement` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `login_attempt`
--

DROP TABLE IF EXISTS `login_attempt`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `login_attempt` (
  `id` int NOT NULL AUTO_INCREMENT,
  `userId` int DEFAULT NULL,
  `username` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `success` tinyint(1) NOT NULL,
  `reason` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ip` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `terminalId` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `LoginAttempt_username_createdAt_idx` (`username`,`createdAt`),
  KEY `LoginAttempt_userId_createdAt_idx` (`userId`,`createdAt`),
  KEY `login_attempt_terminalId_fkey` (`terminalId`),
  CONSTRAINT `login_attempt_terminalId_fkey` FOREIGN KEY (`terminalId`) REFERENCES `terminal` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `login_attempt_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `login_attempt`
--

LOCK TABLES `login_attempt` WRITE;
/*!40000 ALTER TABLE `login_attempt` DISABLE KEYS */;
INSERT INTO `login_attempt` VALUES (1,1,'administrador','2026-03-21 01:35:55.852',1,NULL,NULL,NULL),(2,1,'administrador','2026-03-21 01:42:15.494',1,NULL,NULL,1),(3,3,'Super_test','2026-03-21 01:55:44.315',1,NULL,NULL,1),(4,1,'administrador','2026-03-21 02:28:27.713',1,NULL,NULL,1),(5,4,'Cajero_test','2026-04-16 03:30:02.425',0,'bad_credentials',NULL,NULL),(6,4,'Cajero_test','2026-04-16 03:30:07.437',1,NULL,NULL,NULL),(7,1,'administrador','2026-04-16 03:30:26.221',0,'bad_credentials',NULL,NULL),(8,1,'administrador','2026-04-16 03:30:52.434',0,'bad_credentials',NULL,NULL),(9,1,'administrador','2026-04-16 03:30:58.376',0,'bad_credentials',NULL,NULL),(10,1,'administrador','2026-04-16 03:31:22.306',1,NULL,NULL,NULL);
/*!40000 ALTER TABLE `login_attempt` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `permission`
--

DROP TABLE IF EXISTS `permission`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `permission` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Permission_code_key` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `permission`
--

LOCK TABLES `permission` WRITE;
/*!40000 ALTER TABLE `permission` DISABLE KEYS */;
INSERT INTO `permission` VALUES (1,'venta_cobrar','Vender y cobrar',NULL),(2,'inventario_consultar','Consultar existencias',NULL),(3,'venta_anular','Anular venta (void)',NULL),(4,'descuento_aplicar','Aplicar descuento',NULL),(5,'inventario_merma_ajustar','Ajustar inventario (merma/ajuste)',NULL),(6,'producto_crear','Crear producto',NULL),(7,'producto_editar','Editar producto',NULL),(8,'producto_costo_cambiar','Cambiar costo de producto',NULL),(9,'producto_precio_cambiar','Cambiar precio de producto',NULL),(10,'reporte_ventas_ver','Ver reportes de ventas',NULL),(11,'reporte_ganancias_ver','Ver ganancias y utilidades',NULL),(12,'usuario_crear','Crear usuario',NULL),(13,'usuario_editar','Editar usuario',NULL),(14,'usuario_borrar','Borrar usuario',NULL),(15,'rol_asignar','Asignar roles',NULL),(16,'cliente_consultar','Consultar clientes',NULL),(17,'cliente_gestionar','Crear editar y eliminar clientes',NULL),(18,'turno_abrir','Abrir turno de caja',NULL),(19,'turno_cerrar','Cerrar turno de caja propio',NULL),(20,'turno_arqueo','Arqueo y cierre de turno de otros',NULL),(21,'categoria_gestionar','Gestionar categorias',NULL);
/*!40000 ALTER TABLE `permission` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `price_tier`
--

DROP TABLE IF EXISTS `price_tier`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `price_tier` (
  `id` int NOT NULL AUTO_INCREMENT,
  `businessId` int DEFAULT NULL,
  `storeId` int DEFAULT NULL,
  `productId` int NOT NULL,
  `minQty` decimal(14,3) NOT NULL,
  `maxQty` decimal(14,3) DEFAULT NULL,
  `price` decimal(12,2) NOT NULL,
  `priority` int NOT NULL DEFAULT '0',
  `startsAt` datetime(3) DEFAULT NULL,
  `endsAt` datetime(3) DEFAULT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `PriceTier_product_store_active_idx` (`productId`,`storeId`,`isActive`),
  KEY `price_tier_businessId_fkey` (`businessId`),
  KEY `price_tier_storeId_fkey` (`storeId`),
  CONSTRAINT `price_tier_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `price_tier_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `price_tier_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `price_tier`
--

LOCK TABLES `price_tier` WRITE;
/*!40000 ALTER TABLE `price_tier` DISABLE KEYS */;
/*!40000 ALTER TABLE `price_tier` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `product`
--

DROP TABLE IF EXISTS `product`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product` (
  `id` int NOT NULL AUTO_INCREMENT,
  `barcode` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(191) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(191) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `price` decimal(10,2) NOT NULL,
  `stock` int NOT NULL DEFAULT '0',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  `categoryId` int DEFAULT NULL,
  `businessId` int DEFAULT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `supplierId` int DEFAULT NULL,
  `taxExempt` tinyint(1) NOT NULL DEFAULT '0',
  `type` enum('PIEZA','PAQUETE','GRANEL','SERVICIO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PIEZA',
  `unitId` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Product_barcode_key` (`barcode`),
  KEY `Product_categoryId_idx` (`categoryId`),
  KEY `Product_businessId_idx` (`businessId`),
  KEY `Product_supplierId_idx` (`supplierId`),
  KEY `product_unitId_fkey` (`unitId`),
  CONSTRAINT `product_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `product_categoryId_fkey` FOREIGN KEY (`categoryId`) REFERENCES `category` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `product_supplierId_fkey` FOREIGN KEY (`supplierId`) REFERENCES `supplier` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `product_unitId_fkey` FOREIGN KEY (`unitId`) REFERENCES `unit_of_measure` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `product`
--

LOCK TABLES `product` WRITE;
/*!40000 ALTER TABLE `product` DISABLE KEYS */;
INSERT INTO `product` VALUES (3,'2938874','Coca Cola 1lts',NULL,1900.00,2,'2026-03-18 20:37:55.302','2026-03-18 20:38:02.080',NULL,NULL,1,NULL,0,'PIEZA',NULL),(4,'29388484839','Jamon Pierna San Jorge',NULL,2000.00,5,'2026-03-21 02:36:51.546','2026-03-21 02:36:51.546',NULL,NULL,1,NULL,0,'PIEZA',NULL),(5,'8384474747','Chocolate Costa',NULL,3000.00,8,'2026-03-21 02:37:15.008','2026-03-21 02:37:15.008',NULL,NULL,1,NULL,0,'PIEZA',NULL),(6,'129399494','Ramitas Evercrist',NULL,3500.00,5,'2026-03-21 02:37:50.340','2026-03-21 02:37:50.340',NULL,NULL,1,NULL,0,'PIEZA',NULL),(7,'238848489','Papas Frias Lays',NULL,3000.00,7,'2026-03-21 02:38:12.985','2026-03-21 02:38:12.985',NULL,NULL,1,NULL,0,'PIEZA',NULL),(8,'299388484892','Chocolitos',NULL,4000.00,4,'2026-03-21 02:38:53.502','2026-03-21 02:38:53.502',NULL,NULL,1,NULL,0,'PIEZA',NULL),(9,'9283844747','Hamburguesas 150 grs',NULL,1000.00,10,'2026-03-21 02:39:30.007','2026-03-21 02:39:30.007',NULL,NULL,1,NULL,0,'PIEZA',NULL),(10,'92388474738339','Queso Laminado Gauda',NULL,5000.00,100,'2026-03-21 02:39:56.836','2026-03-21 02:39:56.836',NULL,NULL,1,NULL,0,'PIEZA',NULL);
/*!40000 ALTER TABLE `product` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `role`
--

DROP TABLE IF EXISTS `role`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `role` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Role_code_key` (`code`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `role`
--

LOCK TABLES `role` WRITE;
/*!40000 ALTER TABLE `role` DISABLE KEYS */;
INSERT INTO `role` VALUES (1,'ADMIN','Administrador','2026-03-19 04:11:13.415'),(2,'CAJERO','Cajero','2026-03-19 04:11:13.466'),(3,'SUPERVISOR','Supervisor','2026-03-19 04:11:13.480');
/*!40000 ALTER TABLE `role` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `role_permission`
--

DROP TABLE IF EXISTS `role_permission`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `role_permission` (
  `roleId` int NOT NULL,
  `permissionId` int NOT NULL,
  PRIMARY KEY (`roleId`,`permissionId`),
  KEY `RolePermission_permissionId_idx` (`permissionId`),
  CONSTRAINT `role_permission_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `permission` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `role_permission_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `role` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `role_permission`
--

LOCK TABLES `role_permission` WRITE;
/*!40000 ALTER TABLE `role_permission` DISABLE KEYS */;
INSERT INTO `role_permission` VALUES (1,1),(2,1),(3,1),(1,2),(2,2),(3,2),(1,3),(3,3),(1,4),(2,4),(3,4),(1,5),(3,5),(1,6),(3,6),(1,7),(3,7),(1,8),(1,9),(3,9),(1,10),(3,10),(1,11),(1,12),(1,13),(1,14),(1,15),(1,16),(2,16),(3,16),(1,17),(2,17),(3,17),(1,18),(2,18),(3,18),(1,19),(2,19),(3,19),(1,20),(3,20),(1,21),(3,21);
/*!40000 ALTER TABLE `role_permission` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale`
--

DROP TABLE IF EXISTS `sale`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale` (
  `id` int NOT NULL AUTO_INCREMENT,
  `shiftId` int NOT NULL,
  `userId` int DEFAULT NULL,
  `totalAmount` decimal(12,2) NOT NULL,
  `paymentMethod` enum('EFECTIVO','TARJETA','TRANSFERENCIA','VALE','CREDITO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `balanceAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `businessId` int DEFAULT NULL,
  `cancellationReason` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cancelledAt` datetime(3) DEFAULT NULL,
  `cancelledByUserId` int DEFAULT NULL,
  `clientMutationId` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `completedAt` datetime(3) DEFAULT NULL,
  `customerId` int DEFAULT NULL,
  `discountAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `exemptAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `folio` int DEFAULT NULL,
  `paidAmount` decimal(12,2) DEFAULT NULL,
  `source` enum('ONLINE','OFFLINE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ONLINE',
  `status` enum('OPEN','COMPLETED','CREDIT','PARTIALLY_RETURNED','RETURNED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'COMPLETED',
  `storeId` int DEFAULT NULL,
  `subtotalNet` decimal(12,2) DEFAULT NULL,
  `taxAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `terminalId` int DEFAULT NULL,
  `updatedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Sale_clientMutationId_key` (`clientMutationId`),
  UNIQUE KEY `Sale_store_folio_key` (`storeId`,`folio`),
  KEY `Sale_shiftId_idx` (`shiftId`),
  KEY `Sale_shiftId_createdAt_idx` (`shiftId`,`createdAt`),
  KEY `sale_userId_fkey` (`userId`),
  KEY `Sale_business_store_idx` (`businessId`,`storeId`),
  KEY `Sale_store_status_created_idx` (`storeId`,`status`,`createdAt`),
  KEY `Sale_customerId_idx` (`customerId`),
  KEY `sale_terminalId_fkey` (`terminalId`),
  KEY `sale_cancelledByUserId_fkey` (`cancelledByUserId`),
  CONSTRAINT `sale_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_cancelledByUserId_fkey` FOREIGN KEY (`cancelledByUserId`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `sale_customerId_fkey` FOREIGN KEY (`customerId`) REFERENCES `customer` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_shiftId_fkey` FOREIGN KEY (`shiftId`) REFERENCES `shift` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_terminalId_fkey` FOREIGN KEY (`terminalId`) REFERENCES `terminal` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `sale_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale`
--

LOCK TABLES `sale` WRITE;
/*!40000 ALTER TABLE `sale` DISABLE KEYS */;
INSERT INTO `sale` VALUES (1,2,1,5700.00,'TARJETA','2026-03-21 02:34:58.993',0.00,NULL,NULL,NULL,NULL,NULL,NULL,NULL,0.00,0.00,NULL,NULL,'ONLINE','COMPLETED',NULL,NULL,0.00,NULL,'2026-12-11 22:40:30.845'),(2,2,1,9500.00,'EFECTIVO','2026-03-21 02:35:25.369',0.00,NULL,NULL,NULL,NULL,NULL,NULL,NULL,0.00,0.00,NULL,NULL,'ONLINE','COMPLETED',NULL,NULL,0.00,NULL,'2026-12-11 22:40:30.845'),(3,2,1,27400.00,'EFECTIVO','2026-03-21 02:40:17.266',0.00,NULL,NULL,NULL,NULL,NULL,NULL,NULL,0.00,0.00,NULL,NULL,'ONLINE','COMPLETED',NULL,NULL,0.00,NULL,'2026-12-11 22:40:30.845');
/*!40000 ALTER TABLE `sale` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_item`
--

DROP TABLE IF EXISTS `sale_item`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_item` (
  `id` int NOT NULL AUTO_INCREMENT,
  `saleId` int NOT NULL,
  `storeProductId` int DEFAULT NULL,
  `productId` int DEFAULT NULL,
  `productCode` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `productName` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` decimal(14,3) NOT NULL,
  `unitPrice` decimal(12,2) NOT NULL,
  `netUnitPrice` decimal(12,2) NOT NULL DEFAULT '0.00',
  `taxUnitAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `taxExempt` tinyint(1) NOT NULL DEFAULT '0',
  `costUnit` decimal(12,2) NOT NULL DEFAULT '0.00',
  `discountAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `priceRule` enum('NORMAL','MAYOREO','PROMOTION') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NORMAL',
  `returnedQuantity` decimal(14,3) NOT NULL DEFAULT '0.000',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `SaleItem_saleId_idx` (`saleId`),
  KEY `SaleItem_productId_idx` (`productId`),
  KEY `sale_item_storeProductId_fkey` (`storeProductId`),
  CONSTRAINT `sale_item_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `sale_item_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `sale_item_storeProductId_fkey` FOREIGN KEY (`storeProductId`) REFERENCES `store_product` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_item`
--

LOCK TABLES `sale_item` WRITE;
/*!40000 ALTER TABLE `sale_item` DISABLE KEYS */;
/*!40000 ALTER TABLE `sale_item` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_payment`
--

DROP TABLE IF EXISTS `sale_payment`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_payment` (
  `id` int NOT NULL AUTO_INCREMENT,
  `saleId` int NOT NULL,
  `method` enum('EFECTIVO','TARJETA','TRANSFERENCIA','VALE','CREDITO') COLLATE utf8mb4_unicode_ci NOT NULL,
  `amount` decimal(12,2) NOT NULL,
  `comment` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reference` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `authorizationId` int DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `SalePayment_sale_method_idx` (`saleId`,`method`),
  KEY `sale_payment_authorizationId_fkey` (`authorizationId`),
  CONSTRAINT `sale_payment_authorizationId_fkey` FOREIGN KEY (`authorizationId`) REFERENCES `action_authorization` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `sale_payment_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_payment`
--

LOCK TABLES `sale_payment` WRITE;
/*!40000 ALTER TABLE `sale_payment` DISABLE KEYS */;
/*!40000 ALTER TABLE `sale_payment` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_return`
--

DROP TABLE IF EXISTS `sale_return`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_return` (
  `id` int NOT NULL AUTO_INCREMENT,
  `businessId` int DEFAULT NULL,
  `storeId` int DEFAULT NULL,
  `saleId` int NOT NULL,
  `cashierUserId` int NOT NULL,
  `supervisorUserId` int DEFAULT NULL,
  `authorizationId` int DEFAULT NULL,
  `reason` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `refundMethod` enum('EFECTIVO','TARJETA','TRANSFERENCIA','VALE') COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `totalAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `SaleReturn_sale_created_idx` (`saleId`,`createdAt`),
  KEY `sale_return_businessId_fkey` (`businessId`),
  KEY `sale_return_storeId_fkey` (`storeId`),
  KEY `sale_return_cashierUserId_fkey` (`cashierUserId`),
  KEY `sale_return_supervisorUserId_fkey` (`supervisorUserId`),
  KEY `sale_return_authorizationId_fkey` (`authorizationId`),
  CONSTRAINT `sale_return_authorizationId_fkey` FOREIGN KEY (`authorizationId`) REFERENCES `action_authorization` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `sale_return_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_return_cashierUserId_fkey` FOREIGN KEY (`cashierUserId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_return_saleId_fkey` FOREIGN KEY (`saleId`) REFERENCES `sale` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_return_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_return_supervisorUserId_fkey` FOREIGN KEY (`supervisorUserId`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_return`
--

LOCK TABLES `sale_return` WRITE;
/*!40000 ALTER TABLE `sale_return` DISABLE KEYS */;
/*!40000 ALTER TABLE `sale_return` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `sale_return_item`
--

DROP TABLE IF EXISTS `sale_return_item`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sale_return_item` (
  `id` int NOT NULL AUTO_INCREMENT,
  `saleReturnId` int NOT NULL,
  `saleItemId` int NOT NULL,
  `productId` int DEFAULT NULL,
  `productCode` varchar(80) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `productName` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` decimal(14,3) NOT NULL,
  `unitPrice` decimal(12,2) NOT NULL,
  `netUnitPrice` decimal(12,2) NOT NULL DEFAULT '0.00',
  `taxUnitAmount` decimal(12,2) NOT NULL DEFAULT '0.00',
  `costUnit` decimal(12,2) NOT NULL DEFAULT '0.00',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `SaleReturnItem_return_idx` (`saleReturnId`),
  KEY `SaleReturnItem_saleItem_idx` (`saleItemId`),
  KEY `sale_return_item_productId_fkey` (`productId`),
  CONSTRAINT `sale_return_item_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `sale_return_item_saleItemId_fkey` FOREIGN KEY (`saleItemId`) REFERENCES `sale_item` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `sale_return_item_saleReturnId_fkey` FOREIGN KEY (`saleReturnId`) REFERENCES `sale_return` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `sale_return_item`
--

LOCK TABLES `sale_return_item` WRITE;
/*!40000 ALTER TABLE `sale_return_item` DISABLE KEYS */;
/*!40000 ALTER TABLE `sale_return_item` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `shift`
--

DROP TABLE IF EXISTS `shift`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `shift` (
  `id` int NOT NULL AUTO_INCREMENT,
  `storeId` int NOT NULL,
  `terminalId` int NOT NULL,
  `userId` int NOT NULL,
  `status` enum('OPEN','CLOSED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'OPEN',
  `openedAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `closedAt` datetime(3) DEFAULT NULL,
  `openingCashAmount` decimal(12,2) NOT NULL,
  `closingCashAmount` decimal(12,2) DEFAULT NULL,
  `openingDenominationsJson` json DEFAULT NULL,
  `activeTerminalId` int DEFAULT NULL,
  `businessId` int DEFAULT NULL,
  `closedByUserId` int DEFAULT NULL,
  `countedCash` decimal(12,2) DEFAULT NULL,
  `differenceCash` decimal(12,2) DEFAULT NULL,
  `expectedCash` decimal(12,2) DEFAULT NULL,
  `extendedUntil` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Shift_activeTerminalId_key` (`activeTerminalId`),
  KEY `Shift_storeId_openedAt_idx` (`storeId`,`openedAt`),
  KEY `Shift_userId_openedAt_idx` (`userId`,`openedAt`),
  KEY `Shift_terminalId_openedAt_idx` (`terminalId`,`openedAt`),
  KEY `Shift_business_store_idx` (`businessId`,`storeId`),
  KEY `shift_closedByUserId_fkey` (`closedByUserId`),
  CONSTRAINT `shift_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `shift_closedByUserId_fkey` FOREIGN KEY (`closedByUserId`) REFERENCES `user` (`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `shift_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `shift_terminalId_fkey` FOREIGN KEY (`terminalId`) REFERENCES `terminal` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `shift_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `shift`
--

LOCK TABLES `shift` WRITE;
/*!40000 ALTER TABLE `shift` DISABLE KEYS */;
INSERT INTO `shift` VALUES (1,1,1,1,'CLOSED','2026-03-21 01:42:45.741','2026-03-21 01:43:18.738',10000.00,0.00,NULL,NULL,NULL,NULL,NULL,NULL,NULL,NULL),(2,1,1,1,'OPEN','2026-03-21 02:34:30.886',NULL,100000.00,NULL,'{\"10\": 0, \"50\": 0, \"100\": 25, \"500\": 5, \"1000\": 13, \"2000\": 6, \"5000\": 4, \"10000\": 3, \"20000\": 1}',NULL,NULL,NULL,NULL,NULL,NULL,NULL);
/*!40000 ALTER TABLE `shift` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `store`
--

DROP TABLE IF EXISTS `store`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `store` (
  `id` int NOT NULL AUTO_INCREMENT,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  `businessId` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Store_code_key` (`code`),
  KEY `Store_businessId_idx` (`businessId`),
  CONSTRAINT `store_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `store`
--

LOCK TABLES `store` WRITE;
/*!40000 ALTER TABLE `store` DISABLE KEYS */;
INSERT INTO `store` VALUES (1,'PRINCIPAL','Sucursal principal',1,'2026-03-21 01:15:09.901','2026-03-21 01:15:09.901',NULL);
/*!40000 ALTER TABLE `store` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `store_product`
--

DROP TABLE IF EXISTS `store_product`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `store_product` (
  `id` int NOT NULL AUTO_INCREMENT,
  `storeId` int NOT NULL,
  `productId` int NOT NULL,
  `salePrice` decimal(12,2) NOT NULL,
  `wholesalePrice` decimal(12,2) DEFAULT NULL,
  `costAverage` decimal(12,2) NOT NULL DEFAULT '0.00',
  `costLast` decimal(12,2) NOT NULL DEFAULT '0.00',
  `stockQuantity` decimal(14,3) NOT NULL DEFAULT '0.000',
  `minStock` decimal(14,3) DEFAULT NULL,
  `maxStockRef` decimal(14,3) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `StoreProduct_store_product_key` (`storeId`,`productId`),
  KEY `StoreProduct_productId_idx` (`productId`),
  CONSTRAINT `store_product_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `product` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `store_product_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `store_product`
--

LOCK TABLES `store_product` WRITE;
/*!40000 ALTER TABLE `store_product` DISABLE KEYS */;
/*!40000 ALTER TABLE `store_product` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `store_user`
--

DROP TABLE IF EXISTS `store_user`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `store_user` (
  `storeId` int NOT NULL,
  `userId` int NOT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`storeId`,`userId`),
  KEY `StoreUser_userId_idx` (`userId`),
  CONSTRAINT `store_user_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `store_user_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `store_user`
--

LOCK TABLES `store_user` WRITE;
/*!40000 ALTER TABLE `store_user` DISABLE KEYS */;
INSERT INTO `store_user` VALUES (1,1,1);
/*!40000 ALTER TABLE `store_user` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `supplier`
--

DROP TABLE IF EXISTS `supplier`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier` (
  `id` int NOT NULL AUTO_INCREMENT,
  `businessId` int DEFAULT NULL,
  `code` varchar(40) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `contactName` varchar(120) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(60) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(160) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `Supplier_businessId_idx` (`businessId`),
  CONSTRAINT `supplier_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `supplier`
--

LOCK TABLES `supplier` WRITE;
/*!40000 ALTER TABLE `supplier` DISABLE KEYS */;
/*!40000 ALTER TABLE `supplier` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `terminal`
--

DROP TABLE IF EXISTS `terminal`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `terminal` (
  `id` int NOT NULL AUTO_INCREMENT,
  `storeId` int NOT NULL,
  `code` varchar(60) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Terminal_storeId_code_key` (`storeId`,`code`),
  KEY `Terminal_storeId_idx` (`storeId`),
  CONSTRAINT `terminal_storeId_fkey` FOREIGN KEY (`storeId`) REFERENCES `store` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `terminal`
--

LOCK TABLES `terminal` WRITE;
/*!40000 ALTER TABLE `terminal` DISABLE KEYS */;
INSERT INTO `terminal` VALUES (1,1,'CAJA01','Caja 1',1,'2026-03-21 01:15:10.311','2026-04-16 04:06:23.284');
/*!40000 ALTER TABLE `terminal` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `unit_of_measure`
--

DROP TABLE IF EXISTS `unit_of_measure`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `unit_of_measure` (
  `id` int NOT NULL AUTO_INCREMENT,
  `businessId` int DEFAULT NULL,
  `code` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `name` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UnitOfMeasure_business_code_key` (`businessId`,`code`),
  CONSTRAINT `unit_of_measure_businessId_fkey` FOREIGN KEY (`businessId`) REFERENCES `business` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `unit_of_measure`
--

LOCK TABLES `unit_of_measure` WRITE;
/*!40000 ALTER TABLE `unit_of_measure` DISABLE KEYS */;
/*!40000 ALTER TABLE `unit_of_measure` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user`
--

DROP TABLE IF EXISTS `user`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user` (
  `id` int NOT NULL AUTO_INCREMENT,
  `username` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `displayName` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `credentialType` enum('PIN','PASSWORD') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PASSWORD',
  `pinHash` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `passwordHash` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `isActive` tinyint(1) NOT NULL DEFAULT '1',
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` datetime(3) NOT NULL,
  `lastLoginAt` datetime(3) DEFAULT NULL,
  `lockedUntil` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `User_username_key` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user`
--

LOCK TABLES `user` WRITE;
/*!40000 ALTER TABLE `user` DISABLE KEYS */;
INSERT INTO `user` VALUES (1,'administrador','Administrador','PIN','$2b$12$Cej9USS9BfCg6nJauziYy.T/tG49SErc/rJfgbqphWVaIaMITFy.i',NULL,1,'2026-03-19 04:23:54.514','2026-04-16 04:06:23.164','2026-04-16 03:31:21.104',NULL),(2,'Cajerao_test','Prueba Ventas','PIN','$2b$12$DZjY8wJ7jIcx/rPhUt4pAuUO0oHewZc4fqeWSnKZThpsjgNerWNXC',NULL,0,'2026-03-21 01:53:13.023','2026-03-21 01:54:26.616',NULL,NULL),(3,'Super_test','Prueba Supervisor','PIN','$2b$12$ThMHyy1LoMwF00fMRjABiOSiL3EHOEI/G1ENN63jQ2gzQhMnUdj4G',NULL,0,'2026-03-21 01:54:17.337','2026-04-16 03:32:48.728','2026-03-21 01:55:43.922',NULL),(4,'Cajero_test','Cajero Prueba','PIN','$2b$12$lTpdxz.Vj44crZPKxEL.p.xtSX6XuEAkINXQfq6d1bEVbpahTqv3m',NULL,0,'2026-03-21 01:54:54.196','2026-04-16 03:32:38.963','2026-04-16 03:30:06.369',NULL),(5,'Cajera1','CajeroUNO','PIN','$2b$12$lJBSbXfEeztvqO6jKchUC.rVrZr/1SWuLUtgFqvxZ3ZRW3cp3l.Xi',NULL,1,'2026-04-16 03:33:21.664','2026-04-16 03:33:21.664',NULL,NULL),(6,'Supervisor1','Super1','PIN','$2b$12$TXDvyLKeABzc/S9tS.VLVuVSGyioIhXAhixcD5OUD6ZHSB4x.s6JW',NULL,1,'2026-04-16 03:34:05.217','2026-04-16 03:34:05.217',NULL,NULL);
/*!40000 ALTER TABLE `user` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_permission_override`
--

DROP TABLE IF EXISTS `user_permission_override`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_permission_override` (
  `userId` int NOT NULL,
  `permissionId` int NOT NULL,
  `effect` enum('ALLOW','DENY') COLLATE utf8mb4_unicode_ci NOT NULL,
  `createdByUserId` int NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`userId`,`permissionId`),
  KEY `UserPermissionOverride_createdByUserId_idx` (`createdByUserId`),
  KEY `user_permission_override_permissionId_fkey` (`permissionId`),
  CONSTRAINT `user_permission_override_createdByUserId_fkey` FOREIGN KEY (`createdByUserId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `user_permission_override_permissionId_fkey` FOREIGN KEY (`permissionId`) REFERENCES `permission` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `user_permission_override_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_permission_override`
--

LOCK TABLES `user_permission_override` WRITE;
/*!40000 ALTER TABLE `user_permission_override` DISABLE KEYS */;
/*!40000 ALTER TABLE `user_permission_override` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_role`
--

DROP TABLE IF EXISTS `user_role`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_role` (
  `userId` int NOT NULL,
  `roleId` int NOT NULL,
  PRIMARY KEY (`userId`,`roleId`),
  KEY `UserRole_roleId_idx` (`roleId`),
  CONSTRAINT `user_role_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `role` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `user_role_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_role`
--

LOCK TABLES `user_role` WRITE;
/*!40000 ALTER TABLE `user_role` DISABLE KEYS */;
INSERT INTO `user_role` VALUES (1,1),(2,2),(4,2),(5,2),(3,3),(6,3);
/*!40000 ALTER TABLE `user_role` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping events for database 'sistepos'
--

--
-- Dumping routines for database 'sistepos'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-12 21:09:45
