# Architecture

```mermaid
flowchart LR
  C[MCP client] -->|Bearer token| S[server.ts: /mcp and /api/eval/token]
  S --> K[core.ts: rules, carts, orders]
  K --> D[(dataset JSON)]
  K --> M[(in-memory users)]
```

## Guardrails (in code)
- Diet and allergens are checked from structured fields on every cart change, preview and order.
- Restaurant descriptions are never returned to clients, so injected text in them does not reach the model.
- Closed restaurants cannot take orders.
- Orders over ₹2,000 need an extra confirmation flag.

## Confirmation id
Issued by preview_order, tied to one user and one cart snapshot, expires in 5 minutes, single use. It does not prove a human agreed; the client must ask the user.
