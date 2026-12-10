import {
  promoAvailability,
  promoDiscountForLines,
  type PromoRejection,
} from "@/lib/domain/promo-code";
import {
  countPaidPromoUses,
  findPromoCode,
} from "@/lib/infrastructure/supabase/promo-codes";
import type { OrderItem } from "@/lib/infrastructure/supabase/order-types";

/** Résultat de l'application d'un code promo à un panier. */
export type PromoApplication =
  | { status: "none" }
  | { status: "applied"; code: string; percentOff: number; discount: number }
  | { status: "rejected"; code: string; reason: PromoRejection };

/** Valide un code saisi et calcule la remise sur les produits éligibles du panier. */
export async function applyPromoCode(
  rawCode: string | null | undefined,
  items: OrderItem[],
): Promise<PromoApplication> {
  const raw = (rawCode ?? "").trim();
  if (!raw) return { status: "none" };

  const promo = await findPromoCode(raw);
  if (!promo) return { status: "rejected", code: raw.toUpperCase(), reason: "unknown" };

  const used = promo.maxUses !== null ? await countPaidPromoUses(promo.code) : 0;
  const unavailable = promoAvailability(promo, used);
  if (unavailable) return { status: "rejected", code: promo.code, reason: unavailable };

  const { discount } = promoDiscountForLines(promo, items);
  if (discount <= 0) {
    return { status: "rejected", code: promo.code, reason: "no_eligible_items" };
  }
  return {
    status: "applied",
    code: promo.code,
    percentOff: promo.percentOff,
    discount,
  };
}
