"use server";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ConnectorType } from "@prisma/client";
import { db } from "@/lib/db";
import { assertAdmin } from "@/lib/auth";
import { encryptJson } from "@/lib/crypto";
import { enqueueSync, lookupSupplierReference, processJob, runSupplierSync, testSupplierConnection } from "@/lib/suppliers/sync";

export type SupplierFormState = { error?: string; ok?: boolean } | undefined;

const TYPES = ["DEMO", "REST_API", "XML_FEED", "CSV_FEED", "DATABASE_IMPORT", "MANUAL"] as const;

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/),
  websiteUrl: z.string().trim().url().max(300).optional().or(z.literal("")),
  contactName: z.string().trim().max(120).optional(),
  contactEmail: z.string().trim().email().max(160).optional().or(z.literal("")),
  contactPhone: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(2000).optional(),
  status: z.enum(["ACTIVE", "PAUSED", "DISABLED"]),
  reliabilityScore: z.coerce.number().int().min(0).max(100),
  defaultDeliveryDays: z.coerce.number().int().min(0).max(90),
  syncFrequencyMinutes: z.coerce.number().int().min(0).max(60 * 24 * 30),
  connectorType: z.enum(TYPES),
  endpointUrl: z.string().trim().url().max(500).optional().or(z.literal("")),
  config: z.string().max(20000).optional(),
});

export async function saveSupplier(_: SupplierFormState, form: FormData): Promise<SupplierFormState> {
  await assertAdmin();
  const id = String(form.get("id") ?? "") || null;
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") };
  const v = parsed.data;
  let config: Record<string, unknown> = {};
  if (v.config?.trim()) {
    try {
      config = JSON.parse(v.config);
      if (typeof config !== "object" || Array.isArray(config)) throw new Error();
    } catch {
      return { error: "config: invalid JSON object" };
    }
  }
  const creds = {
    apiKey: String(form.get("cred_apiKey") ?? ""),
    token: String(form.get("cred_token") ?? ""),
    username: String(form.get("cred_username") ?? ""),
    password: String(form.get("cred_password") ?? ""),
  };
  const newCreds = Object.values(creds).some((x) => x.trim()) ? encryptJson(creds) : undefined;
  const clear = form.get("clearCredentials") === "on";

  const supplierData = {
    name: v.name,
    code: v.code.toUpperCase(),
    websiteUrl: v.websiteUrl || null,
    contactName: v.contactName || null,
    contactEmail: v.contactEmail || null,
    contactPhone: v.contactPhone || null,
    notes: v.notes || null,
    status: v.status,
    reliabilityScore: v.reliabilityScore,
    defaultDeliveryDays: v.defaultDeliveryDays,
    syncFrequencyMinutes: v.syncFrequencyMinutes,
  };
  const connectorData = {
    type: v.connectorType as ConnectorType,
    endpointUrl: v.endpointUrl || null,
    config: config as object,
    ...(clear ? { credentialsEnc: null } : newCreds !== undefined ? { credentialsEnc: newCreds } : {}),
  };
  try {
    if (id) {
      const prev = await db.supplierConnector.findUnique({ where: { supplierId: id } });
      const changed = prev && (prev.type !== connectorData.type || prev.endpointUrl !== connectorData.endpointUrl || newCreds !== undefined || clear);
      await db.supplier.update({
        where: { id },
        data: {
          ...supplierData,
          connector: {
            upsert: {
              create: connectorData,
              update: { ...connectorData, ...(changed ? { connectionStatus: "UNTESTED" as const, lastTestMessage: null } : {}) },
            },
          },
        },
      });
    } else {
      const s = await db.supplier.create({ data: { ...supplierData, connector: { create: connectorData } } });
      revalidatePath("/admin/suppliers");
      redirect(`/admin/suppliers/${s.id}`);
    }
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { error: "code: already used" };
    throw e;
  }
  revalidatePath("/admin/suppliers");
  revalidatePath(`/admin/suppliers/${id}`);
  return { ok: true };
}

export async function deleteSupplier(id: string) {
  await assertAdmin();
  const used = await db.orderItem.count({ where: { supplierId: id } });
  if (used > 0) {
    // Keep history: disable instead of deleting a supplier referenced by orders
    await db.supplier.update({ where: { id }, data: { status: "DISABLED" } });
    await db.supplierOffer.updateMany({ where: { supplierId: id }, data: { isAvailable: false } });
  } else {
    await db.supplier.delete({ where: { id } });
  }
  const { repriceAll } = await import("@/lib/pricing/service");
  await repriceAll();
  revalidatePath("/admin/suppliers");
  redirect("/admin/suppliers");
}

/** Search one reference at the supplier (connectors with referenceLookup, e.g. STF B2B) and store the result. */
export async function lookupReference(id: string, reference: string) {
  await assertAdmin();
  const ref = String(reference ?? "").trim().slice(0, 60);
  if (ref.replace(/[^A-Za-z0-9]/g, "").length < 3) return { ok: false, message: "Référence trop courte" };
  const r = await lookupSupplierReference(id, ref);
  revalidatePath(`/admin/suppliers/${id}`);
  revalidatePath("/admin/sync");
  const ok = r.status !== "FAILED";
  const detail = ok ? ` · nouvelles ${r.imported} · mises à jour ${r.updated} · produits à valider ${r.newProducts}` : "";
  return { ok, message: `${r.message ?? r.errors[0]?.message ?? ""}${detail}`.trim() };
}

export async function testConnection(id: string) {
  await assertAdmin();
  const r = await testSupplierConnection(id);
  revalidatePath(`/admin/suppliers/${id}`);
  return r;
}

/** Claim a specific queued job and run it after the response is sent. */
async function runInBackground(jobId: string) {
  after(async () => {
    const claimed = await db.syncJob.updateMany({ where: { id: jobId, status: "QUEUED" }, data: { status: "RUNNING", lockedAt: new Date(), attempts: { increment: 1 } } });
    if (claimed.count) await processJob(jobId);
  });
}

export async function syncNow(id: string) {
  await assertAdmin();
  const job = await enqueueSync(id, "MANUAL");
  if (job.status === "QUEUED") await runInBackground(job.id);
  revalidatePath("/admin/sync");
  revalidatePath(`/admin/suppliers/${id}`);
}

export async function syncAll() {
  await assertAdmin();
  const suppliers = await db.supplier.findMany({ where: { status: "ACTIVE", connector: { type: { in: ["DEMO", "REST_API", "CSV_FEED", "XML_FEED"] } } }, select: { id: true } });
  for (const s of suppliers) {
    const job = await enqueueSync(s.id, "MANUAL");
    if (job.status === "QUEUED") await runInBackground(job.id);
  }
  revalidatePath("/admin/sync");
}

const MAX_FILE = 20 * 1024 * 1024;

export async function importSupplierFile(_: SupplierFormState, form: FormData): Promise<SupplierFormState> {
  await assertAdmin();
  const id = String(form.get("id") ?? "");
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "file required" };
  if (file.size > MAX_FILE) return { error: "file too large (20 MB max)" };
  if (!/\.(csv|xml|txt)$/i.test(file.name)) return { error: "CSV or XML only" };
  const r = await runSupplierSync(id, { trigger: "MANUAL", file: { name: file.name, content: await file.text() } });
  revalidatePath(`/admin/suppliers/${id}`);
  revalidatePath("/admin/sync");
  return r.status === "FAILED" ? { error: r.message ?? r.errors[0]?.message ?? "import failed" } : { ok: true };
}
