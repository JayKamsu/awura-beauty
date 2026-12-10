import { NextResponse } from "next/server";
import { normalizePromoCode } from "@/lib/domain/promo-code";
import { requireAdminFromRequest } from "@/lib/infrastructure/supabase/admin-auth";
import {
  deletePromoCode,
  listPromoCodes,
  savePromoCode,
  type PromoCodeInput,
} from "@/lib/infrastructure/supabase/promo-codes";

/** Liste les codes promo et leur nombre d'utilisations (admin). */
export async function GET(request: Request) {
  const auth = await requireAdminFromRequest(request);
  if ("error" in auth) return auth.error;
  return NextResponse.json({ promoCodes: await listPromoCodes() });
}

function parseDate(value: unknown): string | null {
  if (!value) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Crée ou modifie un code promo (pourcentage, produits ciblés, dates, limite d'utilisations). */
export async function POST(request: Request) {
  const auth = await requireAdminFromRequest(request);
  if ("error" in auth) return auth.error;

  const body = (await request.json()) as Partial<PromoCodeInput>;
  const code = normalizePromoCode(String(body.code ?? ""));
  const percentOff = Number(body.percentOff);
  const maxUses =
    body.maxUses === null || body.maxUses === undefined || String(body.maxUses) === ""
      ? null
      : Math.floor(Number(body.maxUses));

  if (!/^[A-Z0-9_-]{3,32}$/.test(code)) {
    return NextResponse.json({ error: "invalid_code" }, { status: 400 });
  }
  if (!Number.isFinite(percentOff) || percentOff <= 0 || percentOff > 100) {
    return NextResponse.json({ error: "invalid_percent" }, { status: 400 });
  }
  if (maxUses !== null && (!Number.isFinite(maxUses) || maxUses < 1)) {
    return NextResponse.json({ error: "invalid_max_uses" }, { status: 400 });
  }

  const startsAt = parseDate(body.startsAt);
  const endsAt = parseDate(body.endsAt);
  if (startsAt && endsAt && startsAt > endsAt) {
    return NextResponse.json({ error: "invalid_dates" }, { status: 400 });
  }

  const { promo, error } = await savePromoCode({
    id: body.id ? String(body.id) : undefined,
    code,
    percentOff: Math.round(percentOff * 100) / 100,
    productIds: Array.isArray(body.productIds) ? body.productIds.map(String) : [],
    active: body.active !== false,
    startsAt,
    endsAt,
    maxUses,
  });
  if (!promo) {
    return NextResponse.json(
      { error: error ?? "Save failed" },
      { status: error === "code_taken" ? 409 : 500 },
    );
  }
  return NextResponse.json({ promo });
}

/** Supprime un code promo (`?id=`). */
export async function DELETE(request: Request) {
  const auth = await requireAdminFromRequest(request);
  if ("error" in auth) return auth.error;
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const ok = await deletePromoCode(id);
  return ok
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "Delete failed" }, { status: 500 });
}
