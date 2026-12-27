# Twiggy Genie: food ordering over MCP

Web chat: https://twiggy-genie-f22e.onrender.com (needs `GEMINI_API_KEY`; guest profile, no login).

Live MCP endpoint: `https://twiggy-genie-f22e.onrender.com/mcp` (Streamable HTTP, bearer token per user).
Free hosting: the first request after idle can take about a minute.

## Get a test token
```
curl -X POST https://twiggy-genie-f22e.onrender.com/api/eval/token -H "content-type: application/json" -d '{"diet":"veg","allergens":["peanut"],"city":"Chennai","budget":500}'
```
`budget` is optional.

## Connect with MCP Inspector
```
npx @modelcontextprotocol/inspector --cli https://twiggy-genie-f22e.onrender.com/mcp --transport http --header "Authorization: Bearer YOUR_TOKEN" --method tools/list
```

## Tools
search_restaurants, get_menu, add_to_cart (sets the quantity; 0 removes), view_cart, preview_order, place_order, track_order, cancel_order.

## Run locally
`npm install`, `npm test`, `npm start` (port 3001). The dataset is in `dataset/`.

## Assumptions
- The user is at the centre of their city's restaurants; travel takes 4 min per km.
- Delivery fee ₹40, tax 5%, one status step every 30 s.
- Unknown allergen data is treated as unsafe. Over-budget carts are refused.
- State is held in memory and is lost on restart.

## Not built
Signup and login, PostgreSQL, other REST APIs and the evaluation script. There are therefore no evaluation results.

## Environment
`GEMINI_API_KEY` (required for chat), `GEMINI_MODEL` (optional), `PORT`, `DATA_DIR`.

## AI usage
The code and documents were written by Claude (Anthropic). The chat agent runs on Google Gemini.
