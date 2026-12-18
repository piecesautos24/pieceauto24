import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { getCurrentUser } from "@/lib/auth";
import { Container, Card } from "@/components/ui/misc";
import { LoginForm } from "@/components/auth/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.auth.loginTitle, robots: { index: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const { d } = await getI18n();
  const user = await getCurrentUser();
  if (user) redirect(next?.startsWith("/") && !next.startsWith("//") ? next : user.role === "ADMIN" ? "/admin" : "/account");
  return (
    <Container className="max-w-md py-12">
      <h1 className="mb-6 text-center font-display text-2xl font-extrabold tracking-tight">{d.auth.loginTitle}</h1>
      <Card className="p-6"><LoginForm next={next} /></Card>
    </Container>
  );
}
