/* eslint-disable @typescript-eslint/no-explicit-any */
import { local_db } from "@use-stall/core";
import type {
  ExtensionLookupGroup,
  UnifiedPaymentCollectionType,
} from "@use-stall/types";

const to_safe_string = (value: unknown): string => {
  if (value === null || value === undefined) return "";
  return String(value).trim();
};

const format_amount = (value: number, currency: string): string => {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency.toUpperCase()}`;
  }
};

const map_payment = (payment: UnifiedPaymentCollectionType) => {
  const amount_value = payment.amount?.value ?? 0;
  const amount_currency = to_safe_string(payment.amount?.currency || "USD") || "USD";

  return {
    ...payment,
    lookup_title: to_safe_string(payment.order_id || payment.id),
    lookup_description: format_amount(amount_value, amount_currency),
  };
};

export const LOOK_UP: ExtensionLookupGroup[] = [
  {
    id: "payments",
    title: "Payments",
    description: "A list of all your payment transactions",
    data_origin: "remote",
    source: "payments",
    fetch: async ({ search_query }) => {
      const query = search_query.trim().toLowerCase();
      const rows = (await local_db.payments.toArray()) as UnifiedPaymentCollectionType[];

      const mapped = rows
        .map(map_payment)
        .sort((a, b) => to_safe_string(b.created_at).localeCompare(to_safe_string(a.created_at)));

      if (!query) {
        return mapped;
      }

      return mapped.filter((row) => {
        const haystack = [
          row.id,
          row.order_id,
          row.provider_id,
          row.payment_method?.type,
          row.status,
          row.type,
          row.lookup_description,
          row.user_id,
          row.session_id,
        ]
          .map((item) => to_safe_string(item).toLowerCase())
          .join(" ");

        return haystack.includes(query);
      });
    },
    filters: [],
    sorting: {
      key: "created_at",
      order: "desc",
    },
    keys: {
      id: "id",
      image: "profile",
      fallback: "./icons/payments.svg",
      title: {
        value: "{{lookup_title}}",
        format: "string",
      },
      description: {
        value: "{{lookup_description}}",
        format: "string",
      },
      right: {
        value: "{{status}}",
        format: "status",
      },
    },
    actions: [
      {
        id: "create-payment",
        label: "Create Payment",
        close_on_complete: true,
        reopen_on_return: true,
        always_show: true,
        run: ({ helpers }) => {
          helpers.navigate("/extensions/payments/manage-payment");
        },
      },
      {
        id: "view-payment",
        label: "View Payment",
        close_on_complete: true,
        reopen_on_return: true,
        run: ({ item, helpers }) => {
          if (!item?.id) return;
          helpers.navigate(`/extensions/payments/view-payment?id=${item.id}`);
        },
      },
      {
        id: "edit-payment",
        label: "Edit Payment",
        close_on_complete: true,
        reopen_on_return: true,
        run: ({ item, helpers }) => {
          if (!item?.id) return;
          helpers.navigate(`/extensions/payments/manage-payment?id=${item.id}`);
        },
      },
    ],
  },
];
