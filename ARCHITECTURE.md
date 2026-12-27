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

## Chat agent
`public/index.html` calls `/api/chat`. `agent.ts` runs Gemini tool calling through an in-memory MCP client, so it uses the same tools as external clients. The model is not given `place_order`; code calls it only after the person replies "yes".

## Data model (in memory)
- Restaurant: id, name, city, cuisine, rating, open, location
- Dish: id, restaurantId, name, price, diet flags, spice, allergens, prep time
- User (key: token hash): profile, cart, confirmations, orders

## Trade-offs
- Memory instead of PostgreSQL: quick to build, but data is lost on restart and the server cannot scale out.
- Guest profiles instead of signup: no passwords to protect, but no returning users.
- Refusing over-budget carts is safe but strict.
- A lighter Gemini model can be set with `GEMINI_MODEL` for speed, at some cost in quality.
