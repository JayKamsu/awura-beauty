"use client";

import { useTranslation } from "react-i18next";
import {
  liveAnnouncementText,
  useSiteAnnouncement,
} from "@/components/layout/use-site-announcement";

/** Rappel du message d'information dans le panier et au paiement (si activé dans l'admin). */
export function AnnouncementNotice({ className = "" }: { className?: string }) {
  const { i18n } = useTranslation();
  const { announcement } = useSiteAnnouncement();
  const message = announcement?.showCheckout
    ? liveAnnouncementText(announcement, i18n.language)
    : "";
  if (!message) return null;

  return (
    <p
      role="note"
      className={`flex items-start gap-2.5 rounded-xl border border-accent/30 bg-accent/10 px-3 py-2.5 text-sm text-primary ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="mt-0.5 size-4 shrink-0 text-accent"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden
      >
        <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" />
      </svg>
      <span>{message}</span>
    </p>
  );
}
