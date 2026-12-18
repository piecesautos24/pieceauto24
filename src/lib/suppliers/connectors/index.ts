// Connector registry: adding a new integration = implement SupplierConnector and register it here.
import type { ConnectorType } from "@prisma/client";
import type { SupplierConnector } from "./types";
import { demoConnector } from "./demo";
import { csvConnector } from "./csv";
import { xmlConnector } from "./xml";
import { restConnector } from "./rest";
import { databaseImportConnector, manualConnector } from "./manual";

const registry: Record<ConnectorType, SupplierConnector> = {
  DEMO: demoConnector,
  REST_API: restConnector,
  XML_FEED: xmlConnector,
  CSV_FEED: csvConnector,
  DATABASE_IMPORT: databaseImportConnector,
  MANUAL: manualConnector,
};

export function getConnector(type: ConnectorType): SupplierConnector {
  return registry[type];
}

export * from "./types";
