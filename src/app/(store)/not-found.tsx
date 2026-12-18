import { getI18n } from "@/lib/i18n/server";
import { Container } from "@/components/ui/misc";
import { ButtonLink } from "@/components/ui/button";

export default async function NotFound() {
  const { d } = await getI18n();
  return (
    <Container className="py-24 text-center">
      <p className="font-display text-6xl font-black text-brand">404</p>
      <h1 className="mt-2 text-2xl font-bold">{d.common.notFoundTitle}</h1>
      <p className="mt-2 text-muted">{d.common.notFoundText}</p>
      <ButtonLink href="/" className="mt-6">{d.common.backHome}</ButtonLink>
    </Container>
  );
}
