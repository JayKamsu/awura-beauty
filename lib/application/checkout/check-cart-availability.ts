import {
  resolveLineColor,
  stockForColor,
  type ProductColorKey,
} from "@/lib/domain/product-color";
import { getBundleComponents } from "@/lib/infrastructure/supabase/bundles";
import { getProductsBySlugs } from "@/lib/infrastructure/supabase/products";
import type { ProductRow } from "@/lib/infrastructure/supabase/types";

/** État d'une ligne de panier face au stock réel. */
export type CartLineAvailabilityStatus =
  | "ok"
  | "insufficient"
  | "out_of_stock"
  | "invalid_color"
  | "unavailable";

/** Disponibilité d'une ligne de panier : quantité demandée vs quantité commandable. */
export type CartLineAvailability = {
  slug: string;
  colorKey: string | null;
  requested: number;
  /** Quantité maximale commandable pour cette ligne (0 si épuisé ou indisponible). */
  available: number;
  status: CartLineAvailabilityStatus;
};

async function stockOf(
  product: ProductRow,
  colorKey: ProductColorKey | null,
): Promise<number> {
  if (!product.is_bundle) {
    return Math.max(0, stockForColor(product, colorKey));
  }
  const components = await getBundleComponents(product.id);
  if (!components.length) return 0;
  return Math.max(
    0,
    Math.min(
      ...components.map((component) =>
        Math.floor(component.product.stock / Math.max(1, component.quantity)),
      ),
    ),
  );
}

/**
 * Compare chaque ligne du panier au stock réel (par couleur, et par composant pour les packs).
 * Deux lignes du même produit et de la même couleur partagent le même stock.
 */
export async function checkCartAvailability(
  lines: Array<{ slug?: string; quantity?: number; colorKey?: string | null }>,
): Promise<CartLineAvailability[]> {
  const normalized = lines
    .map((line) => ({
      slug: String(line.slug ?? "").trim(),
      quantity: Math.max(0, Math.floor(Number(line.quantity) || 0)),
      colorKey: line.colorKey ?? null,
    }))
    .filter((line) => line.slug && line.quantity > 0)
    .slice(0, 50);

  const products = await getProductsBySlugs([...new Set(normalized.map((l) => l.slug))]);
  const bySlug = new Map(products.map((product) => [product.slug, product]));
  const remaining = new Map<string, number>();

  const result: CartLineAvailability[] = [];
  for (const line of normalized) {
    const product = bySlug.get(line.slug);
    if (!product) {
      result.push({ ...line, requested: line.quantity, available: 0, status: "unavailable" });
      continue;
    }
    const color = resolveLineColor(product.color_variants, line.colorKey);
    if (!color.ok) {
      result.push({ ...line, requested: line.quantity, available: 0, status: "invalid_color" });
      continue;
    }
    const key = `${line.slug}::${color.colorKey ?? ""}`;
    if (!remaining.has(key)) remaining.set(key, await stockOf(product, color.colorKey));
    const left = remaining.get(key) ?? 0;
    remaining.set(key, Math.max(0, left - line.quantity));
    result.push({
      slug: line.slug,
      colorKey: color.colorKey,
      requested: line.quantity,
      available: left,
      status: left <= 0 ? "out_of_stock" : line.quantity > left ? "insufficient" : "ok",
    });
  }
  return result;
}
