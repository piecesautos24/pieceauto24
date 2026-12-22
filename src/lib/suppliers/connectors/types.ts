import type { ConnectorType } from "@prisma/client";

/** What every connector must produce: one supplier offer, normalised. */
export type NormalizedOffer = {
  supplierSku: string;
  name: string;
  brand?: string | null;
  manufacturerRef?: string | null;
  oemRefs: string[];
  ean?: string | null;
  purchasePrice: number;
  currency?: string;
  stockQty: number;
  deliveryDays?: number | null;
  categoryHint?: string | null; // PieceAuto24 category slug, if the mapping provides one
  imageUrl?: string | null;
  description?: string | null;
};

export type ConnectorContext = {
  supplier: { id: string; name: string; code: string; defaultDeliveryDays: number };
  endpointUrl: string | null;
  credentials: Record<string, string>; // decrypted server-side only
  config: Record<string, unknown>;
  file?: { name: string; content: string }; // uploaded supplier export
  /** References already held from this supplier, oldest update first (only for reference-lookup connectors). */
  knownSkus?: string[];
};

export type FetchResult = {
  offers: NormalizedOffer[];
  errors: { sku?: string; message: string }[];
  /** true when the result is the supplier's complete catalogue: offers not present are marked unavailable */
  fullSnapshot: boolean;
};

export type AvailabilityCheck = Record<string, { stockQty: number; purchasePrice?: number }>;

export interface SupplierConnector {
  type: ConnectorType;
  capabilities: {
    remoteFetch: boolean; // can pull data itself (API / feed URL)
    fileImport: boolean; // accepts an uploaded export
    liveAvailability: boolean; // can verify stock for specific SKUs before order confirmation
    referenceLookup?: boolean; // can search one reference on demand (searchReference)
  };
  testConnection(ctx: ConnectorContext): Promise<{ ok: boolean; message: string }>;
  fetchOffers(ctx: ConnectorContext): Promise<FetchResult>;
  checkAvailability?(ctx: ConnectorContext, skus: string[]): Promise<AvailabilityCheck>;
  /** On-demand search of one reference (no catalogue crawl). */
  searchReference?(ctx: ConnectorContext, reference: string): Promise<FetchResult>;
}

export class ConnectorError extends Error {}
