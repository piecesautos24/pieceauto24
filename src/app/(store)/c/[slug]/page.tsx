import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getI18n } from "@/lib/i18n/server";
import { localized } from "@/lib/i18n/config";
import { db } from "@/lib/db";
import { categoryWithDescendants, getSelectedVehicle, searchProducts } from "@/lib/catalog/queries";
import { parseSearchParams, type RawParams } from "@/lib/catalog/params";
import { Container } from "@/components/ui/misc";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { ResultsView } from "@/components/catalog/results-view";
import { CategoryIcon } from "@/components/brand/category-icon";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<RawParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await getI18n();
  const c = await db.category.findUnique({ where: { slug: (await params).slug } });
  return { title: c ? localized(c, "name", locale) : undefined };
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const raw = await searchParams;
  const { d, locale } = await getI18n();
  const found = await categoryWithDescendants(slug);
  if (!found) notFound();
  const { category } = found;
  const [parent, children, vehicle] = await Promise.all([
    category.parentId ? db.category.findUnique({ where: { id: category.parentId } }) : null,
    db.category.findMany({ where: { parentId: category.id, isActive: true }, orderBy: { sortOrder: "asc" } }),
    getSelectedVehicle(),
  ]);
  const sp = { ...parseSearchParams(raw), category: slug, engineId: vehicle?.engineId ?? null };
  const result = await searchProducts(sp, locale);
  const name = localized(category, "name", locale);

  return (
    <Container className="py-8">
      <Breadcrumb items={[
        { label: d.common.home, href: "/" },
        { label: d.common.categories, href: "/categories" },
        ...(parent ? [{ label: localized(parent, "name", locale), href: `/c/${parent.slug}` }] : []),
        { label: name },
      ]} />
      <h1 className="mb-4 flex items-center gap-3 font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
        <CategoryIcon icon={category.icon ?? parent?.icon} className="h-7 w-7 text-brand" />
        {name}
      </h1>
      {children.length > 0 && (
        <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
          {children.map((c) => (
            <Link key={c.slug} href={`/c/${c.slug}`} className="shrink-0 rounded-full border border-border bg-card px-3.5 py-1.5 text-sm font-medium hover:border-brand hover:text-brand">
              {localized(c, "name", locale)}
            </Link>
          ))}
        </div>
      )}
      <ResultsView d={d} result={result} params={sp} raw={raw} basePath={`/c/${slug}`} vehicle={vehicle} />
    </Container>
  );
}
