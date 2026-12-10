/** Code promo : pourcentage de remise, limité à certains produits (liste vide = tout le catalogue). */
export type PromoCode = {
  id: string;
  code: string;
  percentOff: number;
  productIds: string[];
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  maxUses: number | null;
  createdAt: string;
};

/** Raison pour laquelle un code est refusé au checkout. */
export type PromoRejection =
  | "unknown"
  | "inactive"
  | "not_started"
  | "expired"
  | "exhausted"
  | "no_eligible_items";

/** Met un code saisi au format stocké (majuscules, sans espaces). */
export function normalizePromoCode(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

/** Vérifie qu'un code est utilisable à une date donnée (hors produits du panier). */
export function promoAvailability(
  promo: PromoCode,
  usedCount: number,
  now: Date = new Date(),
): PromoRejection | null {
  if (!promo.active) return "inactive";
  if (promo.startsAt && new Date(promo.startsAt) > now) return "not_started";
  if (promo.endsAt && new Date(promo.endsAt) < now) return "expired";
  if (promo.maxUses !== null && usedCount >= promo.maxUses) return "exhausted";
  return null;
}

/** Montant de remise d'un code sur des lignes de panier (seules les lignes éligibles sont remisées). */
export function promoDiscountForLines(
  promo: Pick<PromoCode, "percentOff" | "productIds">,
  lines: Array<{ product_id: string; unit_price: number; quantity: number }>,
): { discount: number; eligibleSubtotal: number } {
  const restricted = promo.productIds.length > 0;
  const eligibleSubtotal = lines
    .filter((line) => !restricted || promo.productIds.includes(line.product_id))
    .reduce((sum, line) => sum + line.unit_price * line.quantity, 0);
  const discount =
    Math.round(eligibleSubtotal * Math.min(100, Math.max(0, promo.percentOff))) / 100;
  return {
    discount: Math.round(discount * 100) / 100,
    eligibleSubtotal: Math.round(eligibleSubtotal * 100) / 100,
  };
}
