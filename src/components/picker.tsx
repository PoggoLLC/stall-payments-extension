import React from "react";
import { host } from "@use-stall/extensions/host";
import { motion } from "framer-motion";
import type { UnifiedOrderType, UnifiedPaymentCollectionType } from "@use-stall/types";
import { useNavigate, useSearchParams } from "react-router-dom";
import { entries, type Entry } from "../ledger";
import { format_currency, format_date } from "../utils";

const { db, useLiveQuery } = host;

const page_transition_variants = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 16 },
};

const LIMIT = 50;

const label_of = (entry: Entry) =>
  entry.payment.payment_method?.name || entry.payment.payment_method?.title || "Payment";

const PaymentPicker = ({ base_currency }: { base_currency: string }) => {
  const navigate = useNavigate();
  const [, set_search_params] = useSearchParams();
  const [query, set_query] = React.useState("");

  const rows = useLiveQuery(
    async () => {
      const [payments, orders] = await Promise.all([
        db.payments.orderBy("created_at").reverse().toArray(),
        db.orders.toArray(),
      ]);
      return entries(payments as UnifiedPaymentCollectionType[], orders as UnifiedOrderType[]);
    },
    [],
    [] as Entry[],
  );

  const term = query.trim().toLowerCase();
  const list = rows
    .filter(
      (entry) =>
        !term ||
        [
          entry.order?.order_number,
          entry.order?.billing?.first_name,
          entry.order?.billing?.last_name,
          label_of(entry),
          entry.payment.amount?.value,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term),
    )
    .slice(0, LIMIT);

  return (
    <motion.div
      variants={page_transition_variants}
      initial="initial"
      animate="animate"
      exit="exit"
      key="payment-picker"
      className="h-full w-full overflow-hidden overflow-y-auto p-5 flex justify-center"
    >
      <div className="w-full max-w-2xl min-h-full h-fit pb-6">
        <div className="sticky -top-5 z-10 backdrop-blur-sm py-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="h-9 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted"
          >
            Back
          </button>
        </div>

        <section className="mt-3 rounded-xl border border-border bg-background p-4">
          <h1 className="text-lg font-semibold">Refund a payment</h1>
          <p className="mt-1 text-sm text-muted-foreground">Pick a payment to continue.</p>

          <div className="mt-4 grid gap-4">
            <input
              value={query}
              autoFocus
              onChange={(event) => set_query(event.target.value)}
              placeholder="Search by order number, customer or method"
              className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />

            <div className="grid gap-2">
              {list.map((entry) => {
                const currency = entry.payment.amount?.currency || base_currency || "USD";
                return (
                  <button
                    key={entry.payment.id}
                    type="button"
                    onClick={() => set_search_params({ id: entry.payment.id })}
                    className="flex items-center justify-between gap-3 rounded-md border border-border p-3 text-left hover:bg-muted"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {label_of(entry)}
                        {entry.order ? ` · Order #${entry.order.order_number}` : ""}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {format_date(entry.payment.created_at)} ·{" "}
                        {format_currency(entry.payment.amount?.value, currency)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs text-muted-foreground">Refundable</p>
                      <p className="text-sm font-medium tabular-nums">
                        {format_currency(entry.left, currency)}
                      </p>
                    </div>
                  </button>
                );
              })}
              {list.length === 0 && (
                <p className="py-6 text-center text-sm text-muted-foreground">No payments to show.</p>
              )}
            </div>
          </div>
        </section>
      </div>
    </motion.div>
  );
};

export default PaymentPicker;
