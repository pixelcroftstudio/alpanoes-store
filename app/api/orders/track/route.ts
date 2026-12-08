import { getOrder, publicOrder } from "@/lib/db";

// Look up an order by its ID and the phone number it was placed with.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id") ?? "";
  const phone = (url.searchParams.get("phone") ?? "").trim();
  const order = id && phone ? await getOrder(id) : null;
  if (!order || order.customer.phone !== phone) {
    return Response.json({ error: "No order found for that ID and phone number." }, { status: 404 });
  }
  return Response.json({ order: publicOrder(order) });
}
