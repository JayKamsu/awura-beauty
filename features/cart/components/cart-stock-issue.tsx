"use client";

import { useTranslation } from "react-i18next";
import type { CartLineIssue } from "@/features/cart/hooks/use-cart-availability";

/** Message de stock d'une ligne du panier, avec l'action qui la corrige (ajuster ou retirer). */
export function CartStockIssue({
  issue,
  onAdjust,
  onRemove,
}: {
  issue: CartLineIssue;
  onAdjust: (quantity: number) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const canAdjust = issue.status === "insufficient" && issue.available > 0;
  const message =
    issue.status === "insufficient"
      ? t("cart.stock.insufficient", { count: issue.available })
      : issue.status === "out_of_stock"
        ? t("cart.stock.outOfStock")
        : issue.status === "invalid_color"
          ? t("cart.stock.invalidColor")
          : t("cart.stock.unavailable");

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-accent/10 px-3 py-2 text-sm"
    >
      <span className="font-medium text-accent">{message}</span>
      <button
        type="button"
        onClick={() => (canAdjust ? onAdjust(issue.available) : onRemove())}
        className="font-medium text-primary underline underline-offset-2 hover:text-accent"
      >
        {canAdjust
          ? t("cart.stock.adjust", { count: issue.available })
          : t("cart.remove")}
      </button>
    </div>
  );
}
