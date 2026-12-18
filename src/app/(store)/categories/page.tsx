import Link from "next/link";
import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { getCategoryTree } from "@/lib/catalog/queries";
import { Container } from "@/components/ui/misc";
import { CategoryIcon } from "@/components/brand/category-icon";
import { Breadcrumb } from "@/components/ui/breadcrumb";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getI18n()).d.common.allCategories };
}

export default async function CategoriesPage() {
  const { d, locale } = await getI18n();
  const tree = await getCategoryTree(locale);
  return (
    <Container className="py-8">
      <Breadcrumb items={[{ label: d.common.home, href: "/" }, { label: d.common.allCategories }]} />
      <h1 className="mb-6 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{d.common.allCategories}</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {tree.map((c) => (
          <section key={c.slug} className="rounded-lg border border-border bg-card p-5">
            <Link href={`/c/${c.slug}`} className="flex items-center gap-3 hover:text-brand">
              <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-soft text-brand"><CategoryIcon icon={c.icon} className="h-5 w-5" /></span>
              <h2 className="font-bold">{c.name}</h2>
            </Link>
            <ul className="mt-3 grid gap-1 text-sm">
              {c.children.map((s) => (
                <li key={s.slug}><Link href={`/c/${s.slug}`} className="text-muted hover:text-brand">{s.name}</Link></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Container>
  );
}
