import { Star } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/types";
import type { RankedOfferView } from "@/lib/sourcing/service";
import { formatPrice } from "@/lib/money";
import { relative } from "@/lib/admin-format";
import { Badge } from "@/components/ui/misc";
import { Table, THead, Th, Td, Tr } from "./table";
import { cn } from "@/lib/utils";

/** INTERNAL supplier comparison: purchase price, stock, freshness, selling price, profit, score. */
export function OffersTable({ d, locale, offers, sellingPrice, action }: {
  d: Dictionary;
  locale: string;
  offers: RankedOfferView[];
  sellingPrice: number | null;
  action?: (offer: RankedOfferView) => React.ReactNode;
}) {
  const s = d.admin.sourcing;
  if (!offers.length) return <p className="p-4 text-sm text-muted">{s.noOffers}</p>;
  return (
    <Table>
      <THead>
        <tr>
          <Th>{s.supplier}</Th><Th className="text-end">{s.purchasePrice}</Th><Th className="text-end">{s.stock}</Th><Th>{s.lastUpdate}</Th>
          <Th>{s.delivery}</Th><Th className="text-end">{s.sellingPrice}</Th><Th className="text-end">{s.profit}</Th><Th className="text-end">{s.score}</Th>{action && <Th />}
        </tr>
      </THead>
      <tbody>
        {offers.map((o) => (
          <Tr key={o.id} className={cn(o.recommended && "bg-brand-soft", !o.eligible && "opacity-55")}>
            <Td>
              <span className="font-semibold">{o.supplierName}</span>
              {o.recommended && <Badge tone="brand" className="ms-2"><Star className="h-3 w-3" />{s.recommended}</Badge>}
              <p className="font-mono text-[11px] text-muted">{o.supplierSku}</p>
            </Td>
            <Td className="text-end font-semibold tabular whitespace-nowrap">{formatPrice(o.purchasePrice, locale)}</Td>
            <Td className="text-end tabular">{o.isAvailable ? o.stockQty : <Badge tone="danger">{d.availability.OUT_OF_STOCK}</Badge>}</Td>
            <Td className="whitespace-nowrap">{relative(o.stockUpdatedAt, locale)} {o.isStale && <Badge tone="warning">{s.stale}</Badge>}</Td>
            <Td className="whitespace-nowrap">{s.days.replace("{v}", String(o.deliveryDays))}</Td>
            <Td className="text-end tabular whitespace-nowrap">{formatPrice(sellingPrice, locale)}</Td>
            <Td className={cn("text-end font-semibold tabular whitespace-nowrap", (o.profit ?? 0) < 0 ? "text-danger" : "text-success")}>
              {o.profit !== null ? formatPrice(o.profit, locale) : "—"}
              {o.marginPercent !== null && <p className="text-[11px] font-normal text-muted">{o.marginPercent.toFixed(1)} %</p>}
            </Td>
            <Td className="text-end tabular">{o.eligible ? o.score.toFixed(1) : "—"}</Td>
            {action && <Td>{action(o)}</Td>}
          </Tr>
        ))}
      </tbody>
    </Table>
  );
}
