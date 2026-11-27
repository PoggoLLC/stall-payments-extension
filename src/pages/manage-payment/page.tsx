import React from "react";
import { db, offline_id, payments, session, useLiveQuery } from "@use-stall/host";
import { motion } from "framer-motion";
import type {
  UnifiedChargedPaymentMethodType,
  UnifiedMethodsType,
  UnifiedPaymentCollectionStatus,
  UnifiedPaymentCollectionTransactionType,
  UnifiedPaymentCollectionType,
} from "@use-stall/types";
import { useNavigate, useSearchParams } from "react-router-dom";
import { safe_to_number } from "../../utils";

const page_transition_variants = {
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: 16 },
};

const payment_status_options: UnifiedPaymentCollectionStatus[] = [
  "pending",
  "processing",
  "completed",
  "failed",
  "cancelled",
];

const payment_type_options: UnifiedPaymentCollectionTransactionType[] = [
  "sale",
  "return",
  "refund",
  "void",
  "pay-out",
  "pay-in",
];

const payment_method_options: UnifiedMethodsType[] = [
  "terminal",
  "soft_pos",
  "payment_link",
  "mobile_money",
  "cash",
  "manual",
];

const build_metadata = (stall_offline_id: string) => {
  const now = new Date().toISOString();
  return {
    stall_offline_id,
    stall_offline_created_at: now,
    stall_offline_updated_at: now,
    stall_offline_deleted_at: "",
  };
};

const amount_of = (currency: string, value: number) => {
  const base = session.currency() || currency;
  return {
    base_currency: base,
    currency,
    rate: currency === base ? 1 : (session.rates()[currency] ?? 1),
    value,
  };
};

const method_of = (
  type: UnifiedMethodsType,
  value: number,
  current?: UnifiedChargedPaymentMethodType,
): UnifiedChargedPaymentMethodType => {
  const instant = type === "cash" || type === "manual";
  return {
    id: type,
    logo: "",
    title: type,
    name: type,
    method_id: "",
    express: false,
    requires_otp: false,
    currencies: [],
    capabilities: ["collect"],
    cash: { tendered: 0, change: 0 },
    ...current,
    type,
    offline_support: instant,
    instant_clear: instant,
    original_amount: value,
  };
};

const ManagePaymentPage = () => {
  const navigate = useNavigate();
  const [search_params] = useSearchParams();
  const payment_id = search_params.get("id") ?? "";
  const is_edit_mode = payment_id.length > 0;

  const existing = useLiveQuery(
    () => (is_edit_mode ? db.payments.get(payment_id) : undefined),
    [payment_id, is_edit_mode],
  ) as UnifiedPaymentCollectionType | undefined;

  const [order_id, set_order_id] = React.useState("");
  const [user_id, set_user_id] = React.useState("");
  const [session_id, set_session_id] = React.useState("");
  const [organization, set_organization] = React.useState("");
  const [location, set_location] = React.useState("");
  const [provider_id, set_provider_id] = React.useState("manual");
  const [method_type, set_method_type] = React.useState<UnifiedMethodsType>("manual");
  const [status, set_status] = React.useState<UnifiedPaymentCollectionStatus>("pending");
  const [payment_type, set_payment_type] =
    React.useState<UnifiedPaymentCollectionTransactionType>("sale");
  const [currency, set_currency] = React.useState("USD");
  const [amount_value, set_amount_value] = React.useState("0.00");
  const [note, set_note] = React.useState("");
  const [saving, set_saving] = React.useState(false);
  const [error_message, set_error_message] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!existing) return;

    set_order_id(existing.order_id ?? "");
    set_user_id(existing.user_id ?? "");
    set_session_id(existing.session_id ?? "");
    set_organization(existing.organization ?? "");
    set_location(existing.location ?? "");
    set_provider_id(existing.provider_id ?? "manual");
    set_method_type(existing.payment_method?.type ?? "manual");
    set_status(existing.status ?? "pending");
    set_payment_type(existing.type ?? "sale");
    set_currency(existing.amount?.currency ?? "USD");
    set_amount_value(String(existing.amount?.value ?? 0));
    set_note(existing.note ?? "");
  }, [existing]);

  const handle_submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const clean_order_id = order_id.trim();
    const clean_user_id = user_id.trim() || "system";
    const clean_session_id = session_id.trim();
    const clean_organization = organization.trim();
    const clean_location = location.trim();
    const clean_provider_id = provider_id.trim() || "manual";
    const clean_currency = currency.trim().toUpperCase() || "USD";
    const clean_note = note.trim();
    const parsed_amount = safe_to_number(amount_value);

    if (!clean_order_id) {
      set_error_message("Order id is required.");
      return;
    }

    if (parsed_amount <= 0) {
      set_error_message("Amount must be greater than 0.");
      return;
    }

    set_saving(true);
    set_error_message(null);

    try {
      const now = new Date().toISOString();

      if (is_edit_mode && existing) {
        await payments.update(existing.id, {
          order_id: clean_order_id,
          user_id: clean_user_id,
          session_id: clean_session_id,
          organization: clean_organization,
          location: clean_location,
          provider_id: clean_provider_id,
          status,
          type: payment_type,
          amount: amount_of(clean_currency, parsed_amount),
          payment_method: method_of(method_type, parsed_amount, existing.payment_method),
          note: clean_note,
          updated_at: now,
        });

        navigate(`/extensions/payments/view-payment?id=${existing.id}`);
        return;
      }

      const id = offline_id();
      const payload: UnifiedPaymentCollectionType = {
        id,
        order_id: clean_order_id,
        parent_id: "",
        refund_id: "",
        user_id: clean_user_id,
        session_id: clean_session_id,
        organization: clean_organization,
        location: clean_location,
        created_at: now,
        updated_at: now,
        status,
        type: payment_type,
        amount: amount_of(clean_currency, parsed_amount),
        provider_id: clean_provider_id,
        config_id: "",
        external_id: "",
        payment_method: method_of(method_type, parsed_amount),
        device: { id: session.device()?.id ?? "", name: session.device()?.name ?? "" },
        note: clean_note,
        metadata: build_metadata(id),
      };

      await payments.create(payload);

      navigate(`/extensions/payments/view-payment?id=${id}`);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Failed to save payment";
      set_error_message(message);
    } finally {
      set_saving(false);
    }
  };

  return (
    <motion.div
      variants={page_transition_variants}
      initial="initial"
      animate="animate"
      exit="exit"
      key="manage-payment"
      className="h-full w-full overflow-hidden overflow-y-auto p-5 flex justify-center"
    >
      <div className="w-full max-w-3xl min-h-full h-fit pb-6">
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
            {is_edit_mode ? "Update Payment" : "Create Payment"}
          </h1>

          <form onSubmit={handle_submit} className="mt-4 grid gap-4">
            <label className="grid gap-1">
              <span className="text-xs font-medium text-muted-foreground">Order ID</span>
              <input
                value={order_id}
                onChange={(event) => set_order_id(event.target.value)}
                placeholder="Order id"
                className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">User ID</span>
                <input
                  value={user_id}
                  onChange={(event) => set_user_id(event.target.value)}
                  placeholder="system"
                  className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Session ID</span>
                <input
                  value={session_id}
                  onChange={(event) => set_session_id(event.target.value)}
                  placeholder="Session id"
                  className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Organization</span>
                <input
                  value={organization}
                  onChange={(event) => set_organization(event.target.value)}
                  placeholder="Organization"
                  className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Location</span>
                <input
                  value={location}
                  onChange={(event) => set_location(event.target.value)}
                  placeholder="Location"
                  className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Amount</span>
                <input
                  value={amount_value}
                  onChange={(event) => set_amount_value(event.target.value)}
                  placeholder="0.00"
                  className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Currency</span>
                <input
                  value={currency}
                  onChange={(event) => set_currency(event.target.value)}
                  placeholder="USD"
                  maxLength={3}
                  className="h-10 rounded-md border border-border px-3 text-sm uppercase outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>

              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Provider ID</span>
                <input
                  value={provider_id}
                  onChange={(event) => set_provider_id(event.target.value)}
                  placeholder="manual"
                  className="h-10 rounded-md border border-border px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Status</span>
                <select
                  value={status}
                  onChange={(event) => set_status(event.target.value as UnifiedPaymentCollectionStatus)}
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {payment_status_options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Type</span>
                <select
                  value={payment_type}
                  onChange={(event) =>
                    set_payment_type(event.target.value as UnifiedPaymentCollectionTransactionType)
                  }
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {payment_type_options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>

              <label className="grid gap-1">
                <span className="text-xs font-medium text-muted-foreground">Method</span>
                <select
                  value={method_type}
                  onChange={(event) => set_method_type(event.target.value as UnifiedMethodsType)}
                  className="h-10 rounded-md border border-border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                >
                  {payment_method_options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="grid gap-1">
              <span className="text-xs font-medium text-muted-foreground">Note</span>
              <textarea
                value={note}
                onChange={(event) => set_note(event.target.value)}
                className="min-h-24 rounded-md border border-border px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
              />
            </label>

            {error_message && <p className="text-sm text-destructive">{error_message}</p>}

            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-70"
            >
              {saving
                ? is_edit_mode
                  ? "Updating..."
                  : "Creating..."
                : is_edit_mode
                  ? "Update Payment"
                  : "Create Payment"}
            </button>
          </form>
        </section>
      </div>
    </motion.div>
  );
};

export default React.memo(ManagePaymentPage);
