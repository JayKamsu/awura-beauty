import { NextResponse } from "next/server";
import { checkCartAvailability } from "@/lib/application/checkout/check-cart-availability";

/** Vérifie le panier contre le stock réel : quantité commandable par ligne et problèmes éventuels. */
export async function POST(request: Request) {
  let body: { items?: unknown };
  try {
    body = (await request.json()) as { items?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  if (!Array.isArray(body.items)) {
    return NextResponse.json({ error: "Invalid items" }, { status: 400 });
  }
  const lines = await checkCartAvailability(
    body.items as Array<{ slug?: string; quantity?: number; colorKey?: string | null }>,
  );
  return NextResponse.json(
    { lines },
    { headers: { "Cache-Control": "no-store" } },
  );
}
