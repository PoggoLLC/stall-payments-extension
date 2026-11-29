import type { StallExtension } from "@use-stall/types";
import { LOOK_UP } from "./look-up";

const app: StallExtension = {
  pages: [
    {
      index: false,
      id: "view-payment",
      ui: "view_payment",
    },
    {
      index: false,
      id: "manage-payment",
      ui: "manage_payment",
    },
    {
      index: false,
      id: "refund",
      ui: "refund_payment",
    },
  ],
  lookup: LOOK_UP,
  handlers: {},
};

export default app;
