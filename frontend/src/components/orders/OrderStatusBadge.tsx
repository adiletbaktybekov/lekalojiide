import React from "react";
import { Badge } from "../ui/Badge";
import { ORDER_STATUS } from "../../lib/manual-payment";

export function OrderStatusBadge({ status }: { status: string }) {
  const item = ORDER_STATUS[status] || { label: status, tone: "neutral" as const };
  return <Badge variant={item.tone}>{item.label}</Badge>;
}
