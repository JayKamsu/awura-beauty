"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { usePreferences } from "@/components/providers/preferences-provider";
import {
  liveAnnouncementText,
  useSiteAnnouncement,
} from "@/components/layout/use-site-announcement";
import { formatPrice } from "@/lib/format/price";
import { useLiveRefresh } from "@/lib/hooks/use-live-refresh";

/** Bandeau du haut : message d'information (Admin → Livraison) puis seuil de livraison gratuite, rafraîchis périodiquement. */
export function AnnouncementBar() {
  const { t, i18n } = useTranslation();
  const { currency } = usePreferences();
  const [freeShippingMin, setFreeShippingMin] = useState<number | null>(null);
  const { announcement, refresh } = useSiteAnnouncement();
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    void refresh();
    try {
      const res = await fetch("/api/shipping/info");
      if (!res.ok) {
        setReady(true);
        return;
      }
      const json = (await res.json()) as { freeShippingMin?: number | null };
      const value = json.freeShippingMin;
      setFreeShippingMin(
        typeof value === "number" && value > 0 ? value : null,
      );
    } catch {
      /* garde la dernière valeur connue */
    } finally {
      setReady(true);
    }
  }, [refresh]);

  useEffect(() => {
    void load();
  }, [load]);

  useLiveRefresh(load, { intervalMs: 60_000 });

  const message = announcement?.showBanner
    ? liveAnnouncementText(announcement, i18n.language)
    : "";
  const showFreeShipping = ready && freeShippingMin !== null;

  if (!message && !showFreeShipping) return null;

  return (
    <div className="text-center text-sm tracking-wide">
      {message ? (
        <p role="status" className="bg-accent px-4 py-2.5 font-medium text-background">
          {message}
        </p>
      ) : null}
      {showFreeShipping ? (
        <p className="bg-primary px-4 py-2 text-background">
          {t("announcement.freeShipping", {
            amount: formatPrice(freeShippingMin, currency, i18n.language),
          })}
        </p>
      ) : null}
    </div>
  );
}
