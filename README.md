# Stall Payments Extension

This extension provides payment lookup and payment management workflows in Stall Flex.

## What It Supports
- Lookup list of payments from remote source backed by local db (`payments`).
- View payment details.
- Create and update payments.

## Lookup Actions
- `Create Payment`
- `View Payment`
- `Edit Payment`

## Routes
- `/extensions/payments/view-payment?id=<payment_id>`
- `/extensions/payments/manage-payment`
- `/extensions/payments/manage-payment?id=<payment_id>`

## Commands
```bash
bun install
bun run test
bun run dev
bun run build
```
