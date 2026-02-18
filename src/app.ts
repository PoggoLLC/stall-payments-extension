import type { StallExtension } from "@use-stall/types";
import { LOOK_UP } from "./look-up";

const app: StallExtension = {
  pages: [
    {
      index: false,
      id: "view-payment",
      title: "View Payment",
      description: "View payment details",
      ui: "view_payment",
    },
    {
      index: false,
      id: "manage-payment",
      title: "Manage Payment",
      description: "Create or update payment",
      ui: "manage_payment",
    },
  ],
  lookup: LOOK_UP,
};

export default app;
