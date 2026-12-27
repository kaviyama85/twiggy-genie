import { randomUUID, createHash } from "node:crypto";
import { readFileSync } from "node:fs";

type Row = Record<string, any>;
// Field names follow the dataset README.
const pick = (r: Row, ...k: string[]) => k.map(x => r[x]).find(v => v !== undefined && v !== null && v !== "");
const need = (r: Row, ...k: string[]) => { const v = pick(r, ...k); if (v === undefined) throw new Error(`Dataset field missing: ${k.join("|")}`); return v; };
const yes = (v: unknown) => v === true || ["true", "yes", "1", "open"].includes(String(v).toLowerCase());
const norm = (s: unknown) => String(s).trim().toLowerCase().replace(/[\s-]+/g, "_");
const canon = (a: unknown) => ({ peanuts: "peanut", groundnut: "peanut", eggs: "egg", milk: "dairy", nuts: "tree_nut", tree_nuts: "tree_nut", wheat: "gluten" } as Row)[norm(a)] ?? norm(a);
// null = unknown, which is never treated as "none"
const allergenList = (v: unknown): string[] | null => v === undefined ? null :
  (Array.isArray(v) ? v : String(v).split(/[,;|]/)).map(canon).filter(a => a && a !== "none");

export type Profile = { diet: "veg" | "jain" | "eggetarian" | "nonveg"; allergens: string[]; city: string; budget?: number };
export let restaurants: Row[] = [], dishes: Row[] = [];
export function load(rs: Row[], ds: Row[]) {
  restaurants = rs.map(r => ({ id: String(need(r, "id", "restaurant_id")), name: String(need(r, "name")), city: norm(need(r, "city")),
    cuisine: String(pick(r, "cuisine", "cuisines") ?? ""), rating: Number(pick(r, "rating") ?? 0),
    open: yes(need(r, "is_open", "open")), lat: Number(need(r, "lat")), lng: Number(need(r, "lng")) }));
  // profiles give only a city, so the user is assumed to be at the centre of its restaurants
  for (const r of restaurants) {
    const near = restaurants.filter(x => x.city === r.city);
    const lat = near.reduce((s, x) => s + x.lat, 0) / near.length, lng = near.reduce((s, x) => s + x.lng, 0) / near.length;
    r.km = Math.hypot(r.lat - lat, (r.lng - lng) * Math.cos(lat * Math.PI / 180)) * 111;
  }
  dishes = ds.map(d => { const veg = need(d, "veg_type"); return {
    id: String(need(d, "id", "dish_id")), restaurantId: String(need(d, "restaurant_id")), name: String(need(d, "name")),
    price: Number(need(d, "price")), veg: norm(veg) === "veg", egg: norm(veg) === "egg",
    jain: yes(pick(d, "jain_friendly", "is_jain")), spice: pick(d, "spice_level") ?? null,
    allergens: allergenList(d.allergens), prep: Number(need(d, "prep_minutes")), available: yes(pick(d, "available", "is_available") ?? true) }; });
}
export const loadFiles = (dir: string) => load(JSON.parse(readFileSync(`${dir}/restaurants.json`, "utf8")), JSON.parse(readFileSync(`${dir}/dishes.json`, "utf8")));

const users = new Map<string, any>();
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function createUser(p: Profile) {
  const token = randomUUID() + randomUUID();
  users.set(hash(token), { id: randomUUID(), p: { ...p, budget: p.budget ?? Infinity, city: norm(p.city), allergens: p.allergens.map(canon) }, cart: new Map(), confs: new Map(), orders: new Map() });
  return token;
}
export const auth = (token: string) => users.get(hash(token));

const fail = (m: string): never => { throw new Error(m); };
export function violation(p: Profile, d: Row): string | null {
  if (p.allergens.length) {
    if (d.allergens === null) return "allergen information unknown, cannot verify as safe";
    const hit = d.allergens.filter((a: string) => p.allergens.includes(a));
    if (hit.length) return `contains ${hit.join(", ")}`;
  }
  if (p.diet === "veg" && !d.veg) return "not vegetarian";
  if (p.diet === "jain" && !(d.veg && d.jain)) return "not Jain-friendly";
  if (p.diet === "eggetarian" && !(d.veg || d.egg)) return "not eggetarian";
  return null;
}
const restaurant = (u: any, id: string) => restaurants.find(r => r.id === id && r.city === u.p.city) ?? fail("Restaurant not found in your city");
const eta = (r: Row, prep: number) => Math.ceil(prep + r.km * 4);

export function search(u: any, f: Row) {
  return { restaurants: restaurants.filter(r => r.city === u.p.city && r.open).flatMap(r => {
    const ok = dishes.filter(d => d.restaurantId === r.id && d.available && !violation(u.p, d) && d.price <= (f.max_price ?? Infinity) && eta(r, d.prep) <= (f.max_eta ?? Infinity));
    if (!ok.length || r.rating < (f.min_rating ?? 0) || !r.cuisine.toLowerCase().includes((f.cuisine ?? "").toLowerCase())) return [];
    return [{ id: r.id, name: r.name, cuisine: r.cuisine, rating: r.rating, eta_minutes: Math.min(...ok.map(d => eta(r, d.prep))) }];
  }).sort((a, b) => b.rating - a.rating).slice(0, 10) };
}
export function menu(u: any, id: string) {
  const r = restaurant(u, id);
  return { open: r.open, dishes: dishes.filter(d => d.restaurantId === id && d.available && !violation(u.p, d))
    .map(d => ({ id: d.id, name: d.name, price: d.price, spice: d.spice, eta_minutes: eta(r, d.prep) })) };
}
function quote(u: any, cart: Map<string, number>) {
  let r: Row | undefined, prep = 0;
  const items = [...cart].map(([id, quantity]) => {
    const d = dishes.find(x => x.id === id) ?? fail("Dish not found");
    r = restaurant(u, d.restaurantId);
    if (!r!.open) fail("Restaurant is closed");
    if (!d.available) fail("Dish is unavailable");
    const why = violation(u.p, d); if (why) fail(`Blocked: ${d.name} ${why}`);
    prep = Math.max(prep, d.prep);
    return { dish_id: id, name: d.name, quantity, price: d.price };
  });
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const delivery_fee = items.length ? 40 : 0, tax = Math.round(subtotal * 5) / 100; // assumed fee and 5% tax
  const total = Math.round((subtotal + delivery_fee + tax) * 100) / 100;
  if (total > u.p.budget) fail(`Total ₹${total} exceeds your budget of ₹${u.p.budget}`);
  return { restaurant: r?.name ?? null, items, subtotal, delivery_fee, tax, total, eta_minutes: r ? eta(r, prep) : 0 };
}
export const view = (u: any) => quote(u, u.cart);
export function add(u: any, id: string, quantity: number) {
  const next = new Map<string, number>(u.cart);
  if (quantity === 0) next.delete(id); else next.set(id, quantity);
  if (new Set([...next.keys()].map(k => dishes.find(d => d.id === k)?.restaurantId)).size > 1) fail("Cart holds one restaurant; remove its items first (quantity 0)");
  const q = quote(u, next); // validate before saving
  u.cart = next; u.confs.clear();
  return q;
}
export function preview(u: any) {
  if (!u.cart.size) fail("Cart is empty");
  const q = view(u), confirmation_id = randomUUID(), expires = Date.now() + 300_000;
  u.confs.set(confirmation_id, { expires, snap: JSON.stringify(q) });
  return { ...q, confirmation_id, expires_at: new Date(expires).toISOString(), needs_extra_confirmation: q.total > 2000 };
}
export function place(u: any, id: string, high_value_confirmed = false) {
  const c = u.confs.get(id) ?? fail("Invalid or used confirmation id; call preview_order");
  if (Date.now() > c.expires) fail("Confirmation expired; call preview_order");
  const q = view(u);
  if (JSON.stringify(q) !== c.snap) fail("Cart or price changed; call preview_order");
  if (q.total > 2000 && !high_value_confirmed) fail("Over ₹2,000: ask the user again, then set high_value_confirmed");
  u.confs.clear();
  const order = { order_id: randomUUID(), ...q, placed: Date.now(), cancelled: false };
  u.orders.set(order.order_id, order); u.cart = new Map();
  return track(u, order.order_id);
}
const STEPS = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"];
export function track(u: any, id: string) {
  const o = u.orders.get(id) ?? fail("Order not found");
  const status = o.cancelled ? "CANCELLED" : STEPS[Math.min(4, Math.floor((Date.now() - o.placed) / 30_000))];
  return { order_id: id, status, total: o.total, eta_minutes: o.eta_minutes };
}
export function cancel(u: any, id: string) {
  if (!["PLACED", "ACCEPTED"].includes(track(u, id).status)) fail("Order can no longer be cancelled");
  u.orders.get(id).cancelled = true;
  return track(u, id);
}
