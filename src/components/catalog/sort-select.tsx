"use client";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useI18n } from "@/lib/i18n/client";
import { Select } from "@/components/ui/form";

export function SortSelect({ value }: { value: string }) {
  const { d } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="hidden text-muted sm:inline">{d.catalog.sortBy}</span>
      <Select
        value={value}
        className="h-9 w-auto"
        onChange={(e) => {
          const p = new URLSearchParams(sp.toString());
          p.set("sort", e.target.value);
          p.delete("page");
          router.push(`${pathname}?${p.toString()}`);
        }}
      >
        <option value="relevance">{d.catalog.sortRelevance}</option>
        <option value="price_asc">{d.catalog.sortPriceAsc}</option>
        <option value="price_desc">{d.catalog.sortPriceDesc}</option>
        <option value="availability">{d.catalog.sortAvailability}</option>
      </Select>
    </label>
  );
}
