// Connector registry: adding a new integration = implement SupplierConnector and register it here.
import type { ConnectorType } from "@prisma/client";
import type { SupplierConnector } from "./types";
import { demoConnector } from "./demo";
import { csvConnector } from "./csv";
import { xmlConnector } from "./xml";
import { restConnector } from "./rest";
import { databaseImportConnector, manualConnector } from "./manual";
import { STF_DRIVER, stfConnector } from "./stf";

const registry: Record<ConnectorType, SupplierConnector> = {
  DEMO: demoConnector,
  REST_API: restConnector,
  XML_FEED: xmlConnector,
  CSV_FEED: csvConnector,
  DATABASE_IMPORT: databaseImportConnector,
  MANUAL: manualConnector,
};

/** A REST_API connector whose config says { "driver": "stf_b2b" } uses the STF B2B connector. */
export function getConnector(type: ConnectorType, config?: unknown): SupplierConnector {
  if (type === "REST_API" && config && typeof config === "object" && (config as { driver?: unknown }).driver === STF_DRIVER) return stfConnector;
  return registry[type];
}

export * from "./types";
