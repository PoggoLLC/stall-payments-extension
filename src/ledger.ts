import type { UnifiedOrderType, UnifiedPaymentCollectionType } from "@use-stall/types";

export const CENT = 0.005;

const ORDERLESS = ["", "charge-amount"];
const DEAD = ["failed", "cancelled"];

export type Entry = {
  payment: UnifiedPaymentCollectionType;
  order: UnifiedOrderType | undefined;
  left: number;
};

const value_of = (payment: UnifiedPaymentCollectionType) =>
  Math.abs(Number(payment.amount?.value) || 0);

const base_of = (payment: UnifiedPaymentCollectionType) =>
  value_of(payment) / (Number(payment.amount?.rate) || 1);

export const entries = (
  payments: UnifiedPaymentCollectionType[],
  orders: UnifiedOrderType[],
): Entry[] => {
  const refunded = new Map<string, number>();
  for (const payment of payments) {
    if (payment.type !== "refund" || DEAD.includes(payment.status) || !payment.parent_id) continue;
    refunded.set(payment.parent_id, (refunded.get(payment.parent_id) ?? 0) + base_of(payment));
  }
  const by = new Map<string, UnifiedOrderType>();
  for (const order of orders) {
    by.set(order.id, order);
    if (order.metadata?.stall_offline_id) by.set(order.metadata.stall_offline_id, order);
  }
  return payments
    .filter(
      (payment) =>
        payment.status === "completed" &&
        payment.type === "sale" &&
        !ORDERLESS.includes(payment.order_id ?? ""),
    )
    .map((payment) => {
      const rate = Number(payment.amount?.rate) || 1;
      const left = Math.max(base_of(payment) - (refunded.get(payment.id) ?? 0), 0) * rate;
      return { payment, order: by.get(payment.order_id), left: Math.round(left * 100) / 100 };
    })
    .filter((entry) => entry.left > CENT);
};
