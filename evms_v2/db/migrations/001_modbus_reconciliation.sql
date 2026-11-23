CREATE TABLE IF NOT EXISTS `ModbusReconciliationAudit` (
  `TransactionNo` int NOT NULL,
  `ChargerId` varchar(45) NOT NULL,
  `TransactionId` int NOT NULL,
  `Account` varchar(45) DEFAULT NULL,
  `Operator` varchar(45) NOT NULL,
  `ReviewReason` varchar(64) NOT NULL,
  `Decision` varchar(16) NOT NULL,
  `Note` varchar(1000) NOT NULL,
  `SampleTime` int DEFAULT NULL,
  `StopTime` int NOT NULL,
  `ResolvedAt` bigint NOT NULL,
  `Energy` decimal(20,4) NOT NULL,
  `Fee` decimal(20,4) NOT NULL,
  `DebitedAmount` decimal(20,4) NOT NULL,
  PRIMARY KEY (`TransactionNo`),
  UNIQUE KEY `ChargerTransaction_UNIQUE` (`ChargerId`, `TransactionId`),
  KEY `ResolvedAt_IDX` (`ResolvedAt`, `TransactionNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
