import test from "node:test";
import assert from "node:assert";
import * as c from "./core.ts";
// tiny fixtures for unit tests only
c.load([{ id: "r", name: "R", city: "X", is_open: true, lat: 13, lng: 80 }],
  [{ id: "ok", restaurant_id: "r", name: "A", price: 100, veg_type: "veg", allergens: [], prep_minutes: 10 },
   { id: "nut", restaurant_id: "r", name: "B", price: 100, veg_type: "veg", allergens: ["peanuts"], prep_minutes: 10 },
   { id: "unk", restaurant_id: "r", name: "C", price: 100, veg_type: "veg", prep_minutes: 10 }]);
const user = () => c.auth(c.createUser({ diet: "veg", allergens: ["peanut"], city: "x", budget: 500 }));
test("allergen and unknown blocked", () => { const u = user(); assert.throws(() => c.add(u, "nut", 1)); assert.throws(() => c.add(u, "unk", 1)); });
test("budget", () => assert.throws(() => c.add(user(), "ok", 5), /budget/));
test("confirmation: invalidated, single use, isolated", () => {
  const u = user(); c.add(u, "ok", 1);
  const old = c.preview(u).confirmation_id; c.add(u, "ok", 2);
  assert.throws(() => c.place(u, old));
  const id = c.preview(u).confirmation_id;
  assert.throws(() => c.place(user(), id));
  const o = c.place(u, id);
  assert.throws(() => c.place(u, id));
  assert.throws(() => c.track(user(), o.order_id));
});
