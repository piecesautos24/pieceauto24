import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { Container } from "@/components/ui/misc";

const PAGES = ["about", "terms", "privacy", "delivery", "returns", "faq"] as const;
type Slug = (typeof PAGES)[number];

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { d } = await getI18n();
  const s = (await params).slug as Slug;
  return PAGES.includes(s) ? { title: d.info[s].title } : {};
}

export default async function InfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const s = (await params).slug as Slug;
  if (!PAGES.includes(s)) notFound();
  const { d } = await getI18n();
  return (
    <Container className="max-w-3xl py-12">
      <h1 className="mb-4 font-display text-3xl font-extrabold tracking-tight">{d.info[s].title}</h1>
      <p className="leading-relaxed text-muted">{d.info[s].body}</p>
    </Container>
  );
}
