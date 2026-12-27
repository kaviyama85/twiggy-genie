# Twiggy Genie: MCP core
1. Unzip the dataset; put `restaurants.json` and `dishes.json` in `dataset/`. Match the field aliases in `src/core.ts` to the dataset README (they are guesses).
2. `npm install && npm test && npm start`
3. Token: `curl -X POST localhost:3001/api/eval/token -H 'content-type: application/json' -d '{"diet":"veg","allergens":["peanut"],"city":"Chennai","budget":500}'`
4. Inspector: `npx @modelcontextprotocol/inspector`, Streamable HTTP, `http://localhost:3001/mcp`, header `Authorization: Bearer <token>`.

Assumptions: state is in memory (lost on restart); fee ₹40, tax 5%, 4 min/km, 30 s per status step; unknown allergens are blocked; over-budget carts are refused.

Not built: web app, agent, signup/login, PostgreSQL, other REST APIs, evals, deployment.
