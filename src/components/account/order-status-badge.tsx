import type { OrderStatus } from "@prisma/client";
import { Badge } from "@/components/ui/misc";

const tone: Record<OrderStatus, "neutral" | "brand" | "success" | "warning" | "danger" | "info"> = {
  PENDING: "warning",
  CONFIRMED: "info",
  PROCESSING: "info",
  ORDERED_FROM_SUPPLIER: "info",
  READY_FOR_DELIVERY: "brand",
  SHIPPED: "brand",
  DELIVERED: "success",
  CANCELLED: "danger",
};

export function OrderStatusBadge({ status, label }: { status: OrderStatus; label: string }) {
  return <Badge tone={tone[status]}>{label}</Badge>;
}
