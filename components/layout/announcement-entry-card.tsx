"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  liveAnnouncementText,
  useSiteAnnouncement,
} from "@/components/layout/use-site-announcement";
import { announcementFingerprint } from "@/lib/domain/site-announcement";

const SEEN_KEY = "awura:announcement-seen";
const DELAY_MS = 2500;
/** Pas de carte là où le message est déjà rappelé (panier, paiement). */
const HIDDEN_PREFIXES = ["/commande", "/panier"];

function readSeen(): string | null {
  try {
    return localStorage.getItem(SEEN_KEY);
  } catch {
    return null;
  }
}

function writeSeen(value: string) {
  try {
    localStorage.setItem(SEEN_KEY, value);
  } catch {
    /* navigation privée : la carte pourra réapparaître, sans gravité */
  }
}

/** Carte d'information affichée une seule fois par visiteur à son arrivée ; réapparaît si le message change. */
export function AnnouncementEntryCard() {
  const { t, i18n } = useTranslation();
  const pathname = usePathname();
  const { announcement } = useSiteAnnouncement();
  const [visible, setVisible] = useState(false);

  const message = announcement?.showEntryCard
    ? liveAnnouncementText(announcement, i18n.language)
    : "";
  const fingerprint = announcement ? announcementFingerprint(announcement) : "";
  const hiddenHere = HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  useEffect(() => {
    if (!message || hiddenHere || visible) return;
    if (readSeen() === fingerprint) return;
    const timer = window.setTimeout(() => {
      // Marqué « vu » dès l'affichage : la carte ne revient pas en changeant de page.
      writeSeen(fingerprint);
      setVisible(true);
    }, DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [message, fingerprint, hiddenHere, visible]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setVisible(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible]);

  if (!visible || !message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-4 z-50 mx-auto max-w-md animate-[awura-entry-card_300ms_ease-out] rounded-2xl border border-border bg-background p-4 shadow-lg"
      style={{ top: "calc(var(--awura-chrome-top, 4rem) + 0.75rem)" }}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent"
        >
          <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.75">
            <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-serif text-lg leading-tight text-primary">
            {t("announcement.entryTitle")}
          </p>
          <p className="mt-1 text-sm text-muted">{message}</p>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          aria-label={t("common.close")}
          className="-mr-1 -mt-1 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-background-alt hover:text-primary"
        >
          ✕
        </button>
      </div>
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="mt-3 w-full rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-background transition hover:opacity-90"
      >
        {t("announcement.entryDismiss")}
      </button>
    </div>
  );
}
