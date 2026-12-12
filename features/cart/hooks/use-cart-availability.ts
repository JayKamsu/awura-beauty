"use client";

import { useEffect, useMemo, useState } from "react";
import { cartLineKey, type CartItem } from "@/features/cart/context/cart-provider";
import type { CartLineAvailability } from "@/lib/application/checkout/check-cart-availability";

/** Problème de stock sur une ligne du panier, indexé par clé de ligne. */
export type CartLineIssue = CartLineAvailability & { lineKey: string };

/** Vérifie le panier auprès du serveur à chaque changement et renvoie les lignes à corriger. */
export function useCartAvailability(items: CartItem[]) {
  const [lines, setLines] = useState<CartLineAvailability[] | null>(null);
  const payload = useMemo(
    () =>
      JSON.stringify(
        items.map((item) => ({
          slug: item.slug,
          quantity: item.quantity,
          colorKey: item.colorKey ?? null,
        })),
      ),
    [items],
  );

  useEffect(() => {
    if (!items.length) {
      setLines([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void fetch("/api/cart/availability", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: JSON.parse(payload) }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as { lines?: CartLineAvailability[] };
          if (!cancelled) setLines(json.lines ?? []);
        })
        .catch(() => {
          /* hors ligne : le serveur revérifiera au paiement */
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- payload résume items
  }, [payload]);

  const issues = useMemo(() => {
    const map = new Map<string, CartLineIssue>();
    if (!lines) return map;
    items.forEach((item, index) => {
      const line = lines[index];
      if (line && line.status !== "ok") {
        map.set(cartLineKey(item), { ...line, lineKey: cartLineKey(item) });
      }
    });
    return map;
  }, [items, lines]);

  return { checked: lines !== null, issues };
}
