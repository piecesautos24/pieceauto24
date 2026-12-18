"use client";
import { useI18n } from "@/lib/i18n/client";
import { Container } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  const { d } = useI18n();
  return (
    <Container className="py-24 text-center">
      <h1 className="text-2xl font-bold">{d.common.errorGeneric}</h1>
      <Button onClick={reset} className="mt-6">{d.common.continue}</Button>
    </Container>
  );
}
