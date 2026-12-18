import { requireAdmin } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { PageHeader } from "@/components/admin/page-header";
import { SupplierForm } from "@/components/admin/supplier-form";

export default async function NewSupplierPage() {
  await requireAdmin();
  const { d } = await getI18n();
  return (
    <>
      <PageHeader title={d.admin.suppliers.add} subtitle={d.admin.suppliers.authorizedOnly} />
      <SupplierForm />
    </>
  );
}
