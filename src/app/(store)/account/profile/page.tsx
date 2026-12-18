import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { Card, CardHeader } from "@/components/ui/misc";
import { DeleteAccountButton, PasswordForm, ProfileForm } from "@/components/account/account-forms";

export default async function ProfilePage() {
  const user = await requireUser();
  const { d } = await getI18n();
  return (
    <div className="space-y-6">
      <Card><CardHeader title={d.account.profile} /><div className="p-5"><ProfileForm user={user} /></div></Card>
      <Card><CardHeader title={d.account.security} /><div className="p-5"><PasswordForm /></div></Card>
      {user.role !== "ADMIN" && (
        <Card><CardHeader title={d.account.deleteAccount} subtitle={d.account.deleteAccountHint} /><div className="p-5"><DeleteAccountButton /></div></Card>
      )}
    </div>
  );
}
