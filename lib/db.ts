import "server-only";
import { connection } from "next/server";
import { Redis } from "@upstash/redis";
import {
  SEED_PRODUCTS, orderTotals,
  type Customer, type Order, type Payment, type Product,
} from "./catalog";

// Data lives in Upstash Redis (Vercel Marketplace). The admin site reads and
// writes the same keys, so both sites see the same products and orders.
//
//   alp:products            hash  id -> product JSON (without stock)
//   alp:stock               hash  id -> stock count (changed with HINCRBY)
//   alp:orders              hash  order id -> order JSON
//   alp:order-seq           int   last order number
//   alp:user-orders:<uid>   list  order ids placed by a signed-in customer
//   alp:seeded              flag  set once the sample catalogue is loaded

const K = {
  products: "alp:products",
  stock: "alp:stock",
  orders: "alp:orders",
  seq: "alp:order-seq",
  userOrders: (uid: string) => `alp:user-orders:${uid}`,
  seeded: "alp:seeded",
};

export class StoreError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

function redisFromEnv(): Redis | null {
  const url = process.env.KV_REST_API_URL ?? process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN ?? process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}

const redis = redisFromEnv();
export const dbConnected = redis !== null;
/** True when orders can be saved: a real database, or local `next dev`. */
export const orderingEnabled = redis !== null || process.env.NODE_ENV === "development";

// ---------- Local development without a database ----------
// Only used by `next dev` before the Redis integration is connected.
// A deployed site without a database shows the sample catalogue read-only.
type Memory = { products: Map<string, Product>; orders: Map<string, Order>; seq: number };
const g = globalThis as unknown as { __alpMemory?: Memory };
function memory(): Memory {
  g.__alpMemory ??= {
    products: new Map(SEED_PRODUCTS.map(p => [p.id, structuredClone(p)])),
    orders: new Map(),
    seq: 1000,
  };
  return g.__alpMemory;
}
const useMemory = !redis && process.env.NODE_ENV === "development";

function requireWritable() {
  if (!redis && !useMemory) {
    throw new StoreError("Ordering isn't switched on yet: the store's database hasn't been connected.", 503);
  }
}

// ---------- Products ----------
async function seedIfEmpty(r: Redis) {
  const claimed = await r.set(K.seeded, Date.now(), { nx: true });
  if (!claimed) return;
  const products: Record<string, string> = {};
  const stock: Record<string, number> = {};
  for (const { stock: s, ...p } of SEED_PRODUCTS) {
    products[p.id] = JSON.stringify(p);
    stock[p.id] = s;
  }
  await r.hset(K.products, products);
  await r.hset(K.stock, stock);
}

function parse<T>(v: unknown): T {
  return (typeof v === "string" ? JSON.parse(v) : v) as T;
}

export async function listProducts(): Promise<Product[]> {
  await connection();
  if (useMemory) return [...memory().products.values()].map(p => ({ ...p }));
  if (!redis) return SEED_PRODUCTS;
  await seedIfEmpty(redis);
  const [rows, stock] = await Promise.all([
    redis.hgetall<Record<string, unknown>>(K.products),
    redis.hgetall<Record<string, unknown>>(K.stock),
  ]);
  return Object.values(rows ?? {}).map(v => {
    const p = parse<Omit<Product, "stock">>(v);
    return { ...p, stock: Math.max(0, Number(stock?.[p.id] ?? 0)) };
  });
}

// ---------- Orders ----------
export type NewOrder = {
  items: { id: string; qty: number }[];
  customer: Customer;
  payment: Payment;
  userId?: string;
};

export async function placeOrder(input: NewOrder): Promise<Order> {
  await connection();
  requireWritable();
  const qtys = new Map<string, number>();
  for (const { id, qty } of input.items) {
    const n = Math.floor(Number(qty));
    if (!id || !(n > 0) || n > 50) throw new StoreError("Your cart has an invalid item.");
    qtys.set(id, (qtys.get(id) ?? 0) + n);
  }
  if (!qtys.size) throw new StoreError("Your cart is empty.");

  // Prices always come from the database, never from the browser.
  const products = new Map((await listProducts()).map(p => [p.id, p]));
  const lines = [...qtys].map(([id, qty]) => {
    const p = products.get(id);
    if (!p) throw new StoreError("An item in your cart is no longer sold.");
    return { id, name: p.name, price: p.price, qty };
  });

  if (useMemory) {
    const m = memory();
    for (const l of lines) {
      const p = m.products.get(l.id)!;
      if (p.stock < l.qty) throw new StoreError(`Only ${p.stock} of "${p.name}" left in stock.`, 409);
    }
    lines.forEach(l => { m.products.get(l.id)!.stock -= l.qty; });
    const order = makeOrder(`ALP-${++m.seq}`, input, lines);
    m.orders.set(order.id, order);
    return order;
  }

  const r = redis!;
  // Take stock one line at a time; if any line runs short, put back what was taken.
  const taken: { id: string; qty: number }[] = [];
  for (const l of lines) {
    const left = await r.hincrby(K.stock, l.id, -l.qty);
    taken.push({ id: l.id, qty: l.qty });
    if (left < 0) {
      await Promise.all(taken.map(t => r.hincrby(K.stock, t.id, t.qty)));
      throw new StoreError(`Only ${Math.max(0, left + l.qty)} of "${l.name}" left in stock.`, 409);
    }
  }
  const seq = await r.incr(K.seq);
  const order = makeOrder(`ALP-${1000 + seq}`, input, lines);
  await r.hset(K.orders, { [order.id]: JSON.stringify(order) });
  if (order.userId) await r.lpush(K.userOrders(order.userId), order.id);
  return order;
}

function makeOrder(id: string, input: NewOrder, lines: Order["items"]): Order {
  return {
    id, date: Date.now(), userId: input.userId, payment: input.payment, status: "New",
    courier: "", tracking: "", customer: input.customer, items: lines, ...orderTotals(lines),
  };
}

export async function getOrder(id: string): Promise<Order | null> {
  await connection();
  const key = id.trim().toUpperCase();
  if (useMemory) return memory().orders.get(key) ?? null;
  if (!redis) return null;
  const v = await redis.hget(K.orders, key);
  return v ? parse<Order>(v) : null;
}

export async function ordersForUser(userId: string): Promise<Order[]> {
  await connection();
  if (useMemory) return [...memory().orders.values()].filter(o => o.userId === userId).sort((a, b) => b.date - a.date);
  if (!redis) return [];
  const ids = await redis.lrange<string>(K.userOrders(userId), 0, 49);
  if (!ids.length) return [];
  const rows = await redis.hmget<Record<string, unknown>>(K.orders, ...ids);
  return Object.values(rows ?? {}).filter(Boolean).map(v => parse<Order>(v)).sort((a, b) => b.date - a.date);
}

// Customers only ever see their own orders, without internal fields.
export function publicOrder(o: Order) {
  const { userId: _u, ...rest } = o;
  void _u;
  return rest;
}
