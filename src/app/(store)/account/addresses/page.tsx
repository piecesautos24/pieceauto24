import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { db } from "@/lib/db";
import { Badge, Card, CardHeader } from "@/components/ui/misc";
import { AddressActions, AddressForm } from "@/components/account/account-forms";

export default async function AddressesPage() {
  const user = await requireUser();
  const { d } = await getI18n();
  const addresses = await db.address.findMany({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }] });
  return (
    <div className="space-y-6">
      <section>
        <h2 className="mb-3 text-lg font-bold">{d.account.addresses}</h2>
        {addresses.length === 0 && <p className="text-sm text-muted">{d.account.noAddresses}</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <Card key={a.id} className="space-y-1 p-4 text-sm">
              <p className="flex items-center gap-2 font-bold">{a.label ?? a.fullName}{a.isDefault && <Badge tone="brand">{d.account.default}</Badge>}</p>
              <p>{a.fullName} · <span dir="ltr">{a.phone}</span></p>
              <p className="text-muted">{a.line1}{a.line2 ? `, ${a.line2}` : ""}, {a.postalCode} {a.city}, {a.governorate}</p>
              <div className="pt-2"><AddressActions id={a.id} isDefault={a.isDefault} /></div>
            </Card>
          ))}
        </div>
      </section>
      <Card>
        <CardHeader title={d.account.addAddress} />
        <div className="p-5"><AddressForm /></div>
      </Card>
    </div>
  );
}
