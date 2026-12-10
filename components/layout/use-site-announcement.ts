"use client";

import { useCallback, useEffect, useState } from "react";
import {
  announcementMessage,
  isAnnouncementLive,
  type SiteAnnouncement,
} from "@/lib/domain/site-announcement";

let cached: SiteAnnouncement | null = null;
let inflight: Promise<SiteAnnouncement | null> | null = null;
const listeners = new Set<(value: SiteAnnouncement | null) => void>();

function fetchAnnouncement(): Promise<SiteAnnouncement | null> {
  inflight ??= fetch("/api/site/announcement")
    .then(async (res) => {
      if (!res.ok) return cached;
      const json = (await res.json()) as { announcement?: SiteAnnouncement };
      cached = json.announcement ?? null;
      listeners.forEach((listener) => listener(cached));
      return cached;
    })
    .catch(() => cached)
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Message d'information du site, partagé entre bandeau, carte d'arrivée et checkout (un seul appel réseau). */
export function useSiteAnnouncement() {
  const [announcement, setAnnouncement] = useState<SiteAnnouncement | null>(cached);

  useEffect(() => {
    listeners.add(setAnnouncement);
    if (!cached) void fetchAnnouncement();
    return () => {
      listeners.delete(setAnnouncement);
    };
  }, []);

  const refresh = useCallback(() => fetchAnnouncement(), []);

  return { announcement, refresh };
}

/** Texte à afficher dans la langue donnée, ou "" si le message est désactivé, vide ou expiré. */
export function liveAnnouncementText(
  announcement: SiteAnnouncement | null,
  language: string,
): string {
  if (!announcement || !isAnnouncementLive(announcement)) return "";
  return announcementMessage(announcement, language);
}
