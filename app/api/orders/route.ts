import { clerkEnabled, currentUserId } from "@/lib/auth";
import { ordersForUser, placeOrder, publicOrder, StoreError } from "@/lib/db";
import { validateCustomer } from "@/lib/validate";
import type { Payment } from "@/lib/catalog";

const PAYMENTS: Payment[] = ["UPI", "Cash on Delivery"];

// Place an order.
export async function POST(request: Request) {
  const userId = await currentUserId();
  if (clerkEnabled && !userId) {
    return Response.json({ error: "Please sign in with Google to place your order." }, { status: 401 });
  }
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.items)) {
    return Response.json({ error: "Something went wrong with your cart. Please try again." }, { status: 400 });
  }
  const { customer, errors } = validateCustomer(body.customer ?? {});
  if (!customer) return Response.json({ error: "Please check your delivery details.", fields: errors }, { status: 400 });
  const payment = PAYMENTS.includes(body.payment) ? (body.payment as Payment) : "UPI";

  try {
    const order = await placeOrder({ items: body.items, customer, payment, userId: userId ?? undefined });
    return Response.json({ order: publicOrder(order) }, { status: 201 });
  } catch (e) {
    if (e instanceof StoreError) return Response.json({ error: e.message }, { status: e.status });
    throw e;
  }
}

// The signed-in customer's own orders.
export async function GET() {
  const userId = await currentUserId();
  if (!userId) return Response.json({ error: "Please sign in to see your orders." }, { status: 401 });
  const orders = await ordersForUser(userId);
  return Response.json({ orders: orders.map(publicOrder) });
}
