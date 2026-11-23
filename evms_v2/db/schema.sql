-- EVMS table definitions only. Load into an empty development database.

CREATE TABLE `Admin` (
  `ID` int NOT NULL AUTO_INCREMENT,
  `username` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `hashed_password` varchar(100) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `permission` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`ID`),
  UNIQUE KEY `ID_UNIQUE` (`ID`),
  UNIQUE KEY `Account_UNIQUE` (`username`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `AuditUser` (
  `EventId` int NOT NULL AUTO_INCREMENT,
  `EventName` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `AdminAC` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `Permission` int DEFAULT '0',
  `Account` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `Password` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `CardId` varchar(8) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Balance` float DEFAULT '0',
  `Name` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT '使用者',
  `LineUid` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Email` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Phone` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Note` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Deactive` tinyint(1) DEFAULT '0',
  `PricingRate` float DEFAULT '1',
  `LastUpdate` int NOT NULL,
  `Paid` float DEFAULT NULL,
  PRIMARY KEY (`EventId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Charger` (
  `ChargerNo` int NOT NULL AUTO_INCREMENT,
  `ChargerId` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `Manufactor` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT 'Everdura',
  `Model` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `SerialNumber` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Connectors` int NOT NULL DEFAULT '1',
  `IP` varchar(15) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `RatedPower` int DEFAULT '0',
  `FirmwareVersion` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Alias` varchar(32) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Exclusive` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `LastUpdate` int NOT NULL,
  `Mode` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT 'power',
  `Online` tinyint(1) NOT NULL DEFAULT '0',
  `IsConnected` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`ChargerNo`),
  UNIQUE KEY `SystemId_UNIQUE` (`ChargerId`),
  UNIQUE KEY `ChargerNo_UNIQUE` (`ChargerNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Floor` (
  `Id` int NOT NULL AUTO_INCREMENT,
  `Name` varchar(45) COLLATE utf8mb4_bin NOT NULL,
  `Svg` json NOT NULL,
  `BgPicture` varchar(100) COLLATE utf8mb4_bin DEFAULT NULL,
  PRIMARY KEY (`Id`),
  UNIQUE KEY `id_UNIQUE` (`Id`),
  UNIQUE KEY `name_UNIQUE` (`Name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `LineEvent` (
  `EventId` int NOT NULL AUTO_INCREMENT,
  `EventType` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `EventContent` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `SenderUid` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `Account` varchar(45) COLLATE utf8mb4_bin DEFAULT NULL,
  `SenderName` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `UpdateTime` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`EventId`),
  UNIQUE KEY `EventId_UNIQUE` (`EventId`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `LiveSettings` (
  `Name` varchar(45) COLLATE utf8mb4_bin NOT NULL,
  `Tou` varchar(45) COLLATE utf8mb4_bin NOT NULL,
  `SiteMaxPower` int NOT NULL DEFAULT '0',
  `ChargerMinPower` int DEFAULT '1',
  `ChargedAmount` int DEFAULT '0',
  PRIMARY KEY (`Name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Tou` (
  `ProfileName` varchar(45) COLLATE utf8mb4_bin NOT NULL,
  `SummerDate` json NOT NULL,
  `SummerNor` json NOT NULL,
  `SummerSat` json NOT NULL,
  `SummerSun` json NOT NULL,
  `NonsumNor` json NOT NULL,
  `NonsumSat` json NOT NULL,
  `NonsumSun` json NOT NULL,
  `LastUpdate` int NOT NULL,
  PRIMARY KEY (`ProfileName`),
  UNIQUE KEY `ProfileName_UNIQUE` (`ProfileName`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `Transaction` (
  `No` int NOT NULL AUTO_INCREMENT,
  `TransactionId` int NOT NULL,
  `ChargerId` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `ChargerAlias` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `ConnectorId` int NOT NULL,
  `Account` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `CardId` varchar(8) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `UserName` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `StartTime` int NOT NULL,
  `StopTime` int DEFAULT NULL,
  `TotalEnergy` float DEFAULT NULL,
  `Fee` float DEFAULT NULL,
  `Mode` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT 'power',
  PRIMARY KEY (`No`),
  UNIQUE KEY `No_UNIQUE` (`No`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE `User` (
  `UserId` int NOT NULL AUTO_INCREMENT,
  `Permission` int DEFAULT '0',
  `Account` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `Password` varchar(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `CardId` varchar(8) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  `Balance` float NOT NULL DEFAULT '0',
  `Name` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT '使用者',
  `LineUid` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Email` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Phone` varchar(10) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Address` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Note` varchar(45) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  `Deactive` tinyint(1) NOT NULL DEFAULT '0',
  `PricingRate` float NOT NULL DEFAULT '1',
  `LastUpdate` int NOT NULL,
  PRIMARY KEY (`UserId`),
  UNIQUE KEY `UserId_UNIQUE` (`UserId`),
  UNIQUE KEY `CardId_UNIQUE` (`CardId`),
  UNIQUE KEY `Account_UNIQUE` (`Account`),
  UNIQUE KEY `Email_UNIQUE` (`Email`),
  UNIQUE KEY `Phone_UNIQUE` (`Phone`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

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
