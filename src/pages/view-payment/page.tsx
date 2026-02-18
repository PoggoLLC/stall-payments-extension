import React from "react";
import { motion } from "framer-motion";
import { useLiveQuery } from "dexie-react-hooks";
import { local_db } from "@use-stall/core";
import type { RuntimeProps, UnifiedPaymentCollectionType } from "@use-stall/types";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format_currency, format_date, safe_to_string } from "../../utils";

const page_transition_variants = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 16 },
};

const ViewPaymentPage = ({ base_currency }: RuntimeProps) => {
  const navigate = useNavigate();
  const [search_params] = useSearchParams();
  const payment_id = search_params.get("id") ?? "";

  const payment = useLiveQuery(
    () => local_db.payments.get(payment_id as never),
    [payment_id],
  ) as UnifiedPaymentCollectionType | undefined;

  if (!payment_id) {
    return (
      <div className="h-full w-full flex items-center justify-center p-5">
        <p className="text-sm text-muted-foreground">Missing payment id in route.</p>
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="h-full w-full flex items-center justify-center p-5">
        <p className="text-sm text-muted-foreground">Loading payment details...</p>
      </div>
    );
  }

  const currency = payment.amount?.currency || base_currency || "USD";
  const amount_value = payment.amount?.value ?? 0;

  return (
    <motion.div
      variants={page_transition_variants}
      initial="initial"
      animate="animate"
      exit="exit"
      key="view-payment"
      className="h-full w-full overflow-hidden overflow-y-auto p-5 flex justify-center"
    >
      <div className="w-full max-w-4xl min-h-full h-fit pb-6">
        <div className="sticky -top-5 z-10 backdrop-blur-sm py-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="h-9 rounded-md border border-border px-3 text-sm font-medium hover:bg-muted"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => navigate(`/extensions/payments/manage-payment?id=${payment.id}`)}
            className="h-9 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            Edit
          </button>
        </div>

        <div className="mt-3 grid gap-4">
          <section className="rounded-xl border border-border bg-background p-4">
            <h1 className="text-xl font-semibold">Payment {safe_to_string(payment.id)}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {safe_to_string(payment.status)} • {format_date(payment.created_at)}
            </p>

            <div className="mt-3 grid gap-2 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Amount</span>
                <span className="font-semibold">
                  {format_currency(amount_value, currency)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Type</span>
                <span className="font-medium">{safe_to_string(payment.type)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Payment Method</span>
                <span className="font-medium">
                  {safe_to_string(payment.payment_method?.type)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Provider</span>
                <span className="font-medium">{safe_to_string(payment.provider_id)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Order ID</span>
                <span className="font-medium">{safe_to_string(payment.order_id)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">User ID</span>
                <span className="font-medium">{safe_to_string(payment.user_id)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Session ID</span>
                <span className="font-medium">{safe_to_string(payment.session_id)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Organization</span>
                <span className="font-medium">{safe_to_string(payment.organization)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Location</span>
                <span className="font-medium">{safe_to_string(payment.location)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted-foreground">Updated At</span>
                <span className="font-medium">{format_date(payment.updated_at)}</span>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-background p-4">
            <h2 className="text-sm font-semibold">Note</h2>
            <p className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap break-words">
              {safe_to_string(payment.note)}
            </p>
          </section>
        </div>
      </div>
    </motion.div>
  );
};

export default React.memo(ViewPaymentPage);
