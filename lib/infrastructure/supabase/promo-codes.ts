import { normalizePromoCode, type PromoCode } from "@/lib/domain/promo-code";
import { createAdminSupabaseClient } from "@/lib/infrastructure/supabase/client";

function mapRow(row: Record<string, unknown>): PromoCode {
  return {
    id: String(row.id),
    code: String(row.code ?? ""),
    percentOff: Number(row.percent_off ?? 0),
    productIds: Array.isArray(row.product_ids) ? row.product_ids.map(String) : [],
    active: row.active !== false,
    startsAt: row.starts_at ? String(row.starts_at) : null,
    endsAt: row.ends_at ? String(row.ends_at) : null,
    maxUses:
      row.max_uses === null || row.max_uses === undefined ? null : Number(row.max_uses),
    createdAt: String(row.created_at ?? ""),
  };
}

/** Code promo avec son nombre d'utilisations (commandes payées). */
export type PromoCodeWithUsage = PromoCode & { usedCount: number };

/** Nombre de commandes payées ayant utilisé un code. */
export async function countPaidPromoUses(code: string): Promise<number> {
  const supabase = createAdminSupabaseClient();
  if (!supabase) return 0;
  const { count } = await supabase
    .from("orders")
    .select("id", { count: "exact", head: true })
    .eq("promo_code", code)
    .eq("payment_status", "paid");
  return count ?? 0;
}

/** Cherche un code promo par sa valeur saisie (insensible à la casse) ; null si inconnu. */
export async function findPromoCode(raw: string): Promise<PromoCode | null> {
  const code = normalizePromoCode(raw);
  if (!code) return null;
  const supabase = createAdminSupabaseClient();
  if (!supabase) return null;
  const { data, error } = await supabase
    .from("promo_codes")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  if (error || !data) return null;
  return mapRow(data as Record<string, unknown>);
}

/** Liste tous les codes promo avec leur usage, du plus récent au plus ancien (admin). */
export async function listPromoCodes(): Promise<PromoCodeWithUsage[]> {
  const supabase = createAdminSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from("promo_codes")
    .select("*")
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  const promos = (data as Record<string, unknown>[]).map(mapRow);

  const usage = new Map<string, number>();
  if (promos.length) {
    const { data: orders } = await supabase
      .from("orders")
      .select("promo_code")
      .eq("payment_status", "paid")
      .in(
        "promo_code",
        promos.map((promo) => promo.code),
      );
    for (const row of (orders ?? []) as Array<{ promo_code: string | null }>) {
      if (!row.promo_code) continue;
      usage.set(row.promo_code, (usage.get(row.promo_code) ?? 0) + 1);
    }
  }
  return promos.map((promo) => ({ ...promo, usedCount: usage.get(promo.code) ?? 0 }));
}

/** Données modifiables d'un code promo (création ou mise à jour). */
export type PromoCodeInput = {
  id?: string;
  code: string;
  percentOff: number;
  productIds: string[];
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  maxUses: number | null;
};

/** Crée ou met à jour un code promo (admin) ; renvoie l'erreur Supabase en cas d'échec (ex. code déjà pris). */
export async function savePromoCode(
  input: PromoCodeInput,
): Promise<{ promo: PromoCode | null; error: string | null }> {
  const supabase = createAdminSupabaseClient();
  if (!supabase) return { promo: null, error: "Supabase is not configured" };
  const payload = {
    code: normalizePromoCode(input.code),
    percent_off: input.percentOff,
    product_ids: input.productIds,
    active: input.active,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    max_uses: input.maxUses,
  };
  const query = input.id
    ? supabase.from("promo_codes").update(payload).eq("id", input.id)
    : supabase.from("promo_codes").insert(payload);
  const { data, error } = await query.select("*").maybeSingle();
  if (error || !data) {
    return {
      promo: null,
      error: error?.code === "23505" ? "code_taken" : (error?.message ?? "Save failed"),
    };
  }
  return { promo: mapRow(data as Record<string, unknown>), error: null };
}

/** Supprime un code promo (admin). Les commandes passées gardent le code en texte. */
export async function deletePromoCode(id: string): Promise<boolean> {
  const supabase = createAdminSupabaseClient();
  if (!supabase) return false;
  const { error } = await supabase.from("promo_codes").delete().eq("id", id);
  return !error;
}
