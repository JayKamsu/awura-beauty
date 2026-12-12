"use client";

import { AnnouncementNotice } from "@/components/layout/announcement-notice";
import Image from "next/image";
import Link from "next/link";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ProductColorSwatch } from "@/components/ui/product-card";
import { usePreferences } from "@/components/providers/preferences-provider";
import { useAuth } from "@/features/auth/context/auth-provider";
import { CartStockIssue } from "@/features/cart/components/cart-stock-issue";
import { cartLineKey, useCart } from "@/features/cart/context/cart-provider";
import { useCartAvailability } from "@/features/cart/hooks/use-cart-availability";
import { formatPrice } from "@/lib/format/price";
import { parseProductColorKey } from "@/lib/domain/product-color";

/** Page panier : liste des articles ajoutés, gestion des quantités et accès au tunnel de commande. */
export function CartPageContent() {
  const { t, i18n } = useTranslation();
  const { currency } = usePreferences();
  const { user, loading: authLoading } = useAuth();
  const { items, subtotal, setQuantity, removeItem, itemCount } = useCart();
  const { issues } = useCartAvailability(items);

  const checkoutHref = user
    ? "/commande"
    : `/compte/connexion?redirect=${encodeURIComponent("/commande")}`;

  if (itemCount === 0) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 py-20 text-center md:px-6">
        <h1 className="font-serif text-4xl text-primary">{t("cart.title")}</h1>
        <p className="text-muted">{t("cart.empty")}</p>
        <Button href="/boutique" size="lg">
          {t("cart.continueShopping")}
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-14 md:px-6">
      <h1 className="font-serif text-4xl text-primary">{t("cart.title")}</h1>

      <div className="space-y-4">
        {items.map((item) => {
          const lineKey = cartLineKey(item);
          const issue = issues.get(lineKey);
          const maxQuantity =
            issue && issue.status === "insufficient" ? issue.available : undefined;
          const colorKey = parseProductColorKey(item.colorKey);
          const label = colorKey
            ? `${item.name} — ${t(`shop.colors.${colorKey}`)}`
            : item.name;
          return (
          <article
            key={lineKey}
            className="flex flex-col gap-4 rounded-2xl bg-background-alt/70 p-4 sm:flex-row sm:items-center"
          >
            <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-background">
              <Image
                src={item.imageUrl}
                alt={label}
                fill
                className="object-contain p-2"
                sizes="96px"
              />
            </div>
            <div className="flex flex-1 flex-col gap-2">
              <Link
                href={
                  colorKey
                    ? `/boutique/${item.slug}?couleur=${colorKey}`
                    : `/boutique/${item.slug}`
                }
                className="font-serif text-xl text-primary hover:text-accent"
              >
                {item.name}
              </Link>
              {colorKey ? (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <ProductColorSwatch colorKey={colorKey} size="sm" selected />
                  {t(`shop.colors.${colorKey}`)}
                </p>
              ) : null}
              <p className="text-sm text-muted">
                {formatPrice(item.unitPrice, currency, i18n.language)}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
                  {t("cart.quantity")}
                  <input
                    type="number"
                    min={1}
                    max={maxQuantity}
                    value={item.quantity}
                    onChange={(e) =>
                      setQuantity(lineKey, Number(e.target.value) || 1)
                    }
                    className="h-11 w-16 rounded-lg border border-border bg-background px-2"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => removeItem(lineKey)}
                  className="inline-flex min-h-11 items-center rounded-xl px-2 text-sm text-accent hover:text-accent-light"
                >
                  {t("cart.remove")}
                </button>
              </div>
              {issue ? (
                <CartStockIssue
                  issue={issue}
                  onAdjust={(quantity) => setQuantity(lineKey, quantity)}
                  onRemove={() => removeItem(lineKey)}
                />
              ) : null}
            </div>
            <p className="font-medium text-primary sm:text-right">
              {formatPrice(item.unitPrice * item.quantity, currency, i18n.language)}
            </p>
          </article>
          );
        })}
      </div>

      <AnnouncementNotice />

      <div className="flex flex-col gap-4 rounded-2xl border border-border p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-muted">{t("cart.subtotal")}</p>
          <p className="font-serif text-3xl text-primary">
            {formatPrice(subtotal, currency, i18n.language)}
          </p>
          {!authLoading && !user ? (
            <p className="mt-2 text-sm text-muted">{t("cart.loginRequired")}</p>
          ) : null}
        </div>
        {issues.size > 0 ? (
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <Button type="button" size="lg" disabled>
              {user ? t("cart.checkout") : t("cart.checkoutLogin")}
            </Button>
            <p className="text-sm text-accent">{t("cart.stock.fixFirst")}</p>
          </div>
        ) : (
          <Button href={checkoutHref} size="lg">
            {user ? t("cart.checkout") : t("cart.checkoutLogin")}
          </Button>
        )}
      </div>
    </main>
  );
}
