# Stall Payments Extension

This extension provides payment lookup, details and refunds in Stall Flex. Payments are taken only through Flex's pay flow (`pay`), so this extension can't create or edit them.

## What It Supports
- Lookup list of payments from remote source backed by local db (`payments`).
- View payment details.
- Refund payments.

## Lookup Actions
- `View Payment`

## Routes
- `/extensions/payments/view-payment?id=<payment_id>`
- `/extensions/payments/refund?id=<payment_id>`

## Commands
```bash
bun install
bun run dev
bun run check
bun run build
```
