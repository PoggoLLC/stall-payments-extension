import React from "react";
import { host } from "@use-stall/extensions/host";
import { motion } from "framer-motion";
import type { RuntimeProps, UnifiedOrderType, UnifiedPaymentCollectionType } from "@use-stall/types";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format_currency } from "../../utils";
import PaymentPicker from "../../components/picker";

const { db, refunds, useLiveQuery } = host;

type Quote = Awaited<ReturnType<typeof refunds.quote>>;

const page_transition_variants = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 16 },
};

const message_of = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const RefundPaymentPage = ({ base_currency }: RuntimeProps) => {
  const navigate = useNavigate();
  const [search_params] = useSearchParams();
  const payment_id = search_params.get("id") ?? "";

  const payment = useLiveQuery(() => db.payments.get(payment_id), [payment_id]) as
    | UnifiedPaymentCollectionType
    | undefined;
  const linked = payment?.order_id ?? "";
  const order = useLiveQuery(
    async () =>
      (await db.orders.get(linked)) ??
      (await db.orders.filter((row) => !!linked && row.metadata?.stall_offline_id === linked).first()),
    [linked],
  ) as UnifiedOrderType | undefined;
  const order_id = order?.id || linked;

  const [amount, set_amount] = React.useState("");
  const [tender, set_tender] = React.useState("");
  const [reason, set_reason] = React.useState("Customer request");
  const [quote, set_quote] = React.useState<Quote | null>(null);
  const [saving, set_saving] = React.useState(false);
  const [error, set_error] = React.useState("");
  const filled = React.useRef("");

  const input = React.useMemo(
    () => ({
      order_id,
      refund_type: "amount" as const,
      reason,
      amount: Number(amount) || 0,
      allocations: [{ payment_id, amount: Number(amount) || 0, tender_id: tender }],
    }),
    [order_id, payment_id, reason, amount, tender],
  );

  React.useEffect(() => {
    if (!order_id) return;
    let live = true;
    const timer = setTimeout(() => {
      refunds
        .quote(input)
        .then((next) => {
          if (!live) return;
          set_quote(next);
          set_error("");
        })
        .catch((e: unknown) => live && set_error(message_of(e, "Refunds need a connection")));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [order_id, input]);

  const allocation = quote?.allocations.find((item) => item.payment_id === payment_id);

  React.useEffect(() => {
    if (!allocation || filled.current === payment_id) return;
    filled.current = payment_id;
    set_amount(allocation.refundable.toFixed(2));
  }, [allocation, payment_id]);

  const currency = quote?.currency || order?.currency || payment?.amount?.currency || base_currency || "USD";
  const money = (value: number) => format_currency(value, currency);
  const issue = quote?.issues[0] ?? "";

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    set_saving(true);
    set_error("");
    try {
      await refunds.create(input);
      navigate(`/extensions/payments/view-payment?id=${payment_id}`);
    } catch (e: unknown) {
      set_error(message_of(e, "Failed to refund"));
    } finally {
      set_saving(false);
    }
  };

  if (!payment_id) return <PaymentPicker base_currency={base_currency} />;

  if (!payment) {
    return (
      <div className="h-full w-full flex items-center justify-center p-5">
        <p className="text-sm text-muted-foreground">Loading payment details...</p>
      </div>
    );
  }

  const name = payment.payment_method?.name || payment.payment_method?.title || "Payment";

  return (
    <motion.div
      variants={page_transition_variants}
      initial="initial"
      animate="animate"
      exit="exit"
      key="refund-payment"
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
          <h1 className="text-lg font-semibold">
            Refund {name}
            {order ? ` · Order #${order.order_number}` : ""}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {allocation
              ? `Paid ${format_currency(payment.amount?.value, payment.amount?.currency || currency)} · Refundable ${money(allocation.refundable)}`
              : `Paid ${format_currency(payment.amount?.value, payment.amount?.currency || currency)}`}
          </p>

          {!order_id ? (
            <p className="mt-4 text-sm text-destructive">This payment isn't linked to an order.</p>
          ) : (
            <form onSubmit={submit} className="mt-4 grid gap-4">
              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Amount</span>
                <input
                  value={amount}
                  inputMode="decimal"
                  onChange={(event) => set_amount(event.target.value)}
                  placeholder={allocation ? allocation.refundable.toFixed(2) : "0.00"}
                  className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>

              {quote && allocation?.route === "manual" && quote.tenders.length > 0 && (
                <div className="grid gap-1">
                  <span className="text-xs font-medium text-muted-foreground">Pay back with</span>
                  <div className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1">
                    {quote.tenders.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => set_tender(item.id)}
                        className={`h-8 truncate rounded px-2 text-sm font-medium ${allocation.tender_id === item.id ? "bg-background shadow-sm" : "text-muted-foreground"}`}
                      >
                        {item.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {allocation?.route === "provider" && (
                <p className="text-sm text-muted-foreground">Refunds to the original payment.</p>
              )}

              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Reason</span>
                <textarea
                  value={reason}
                  onChange={(event) => set_reason(event.target.value)}
                  className="min-h-24 rounded-md border border-border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>

              {(error || issue) && <p className="text-sm text-destructive">{error || issue}</p>}

              <button
                type="submit"
                disabled={saving || !quote || !!issue || !reason.trim()}
                className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-70"
              >
                {saving ? "Refunding..." : `Refund ${money(quote?.amount ?? 0)}`}
              </button>
            </form>
          )}
        </section>
      </div>
    </motion.div>
  );
};

export default React.memo(RefundPaymentPage);
