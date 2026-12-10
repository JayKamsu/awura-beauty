/** Message d'information du site (un texte par langue) et les endroits où il s'affiche. */
export type SiteAnnouncement = {
  enabled: boolean;
  messageFr: string;
  messageEn: string;
  messageEs: string;
  /** Bandeau en haut de toutes les pages. */
  showBanner: boolean;
  /** Carte affichée une seule fois à l'arrivée sur le site (par visiteur et par message). */
  showEntryCard: boolean;
  /** Rappel dans le récapitulatif du paiement. */
  showCheckout: boolean;
  /** Date ISO après laquelle le message n'est plus affiché nulle part ; null = sans fin. */
  endsAt: string | null;
};

/** Valeur par défaut quand rien n'est configuré : bandeau désactivé. */
export const DEFAULT_SITE_ANNOUNCEMENT: SiteAnnouncement = {
  enabled: false,
  messageFr: "",
  messageEn: "",
  messageEs: "",
  showBanner: true,
  showEntryCard: true,
  showCheckout: true,
  endsAt: null,
};

/** True si le message est activé, rempli et pas encore expiré. */
export function isAnnouncementLive(
  announcement: SiteAnnouncement,
  now: Date = new Date(),
): boolean {
  if (!announcement.enabled || !announcement.messageFr.trim()) return false;
  return !announcement.endsAt || new Date(announcement.endsAt) > now;
}

/** Empreinte courte d'un message, pour réafficher la carte d'arrivée quand le texte change. */
export function announcementFingerprint(announcement: SiteAnnouncement): string {
  const text = `${announcement.messageFr}|${announcement.messageEn}|${announcement.messageEs}`;
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return String(hash >>> 0);
}

/** Message à afficher pour une langue ; retombe sur le français si la traduction est vide. */
export function announcementMessage(
  announcement: SiteAnnouncement,
  language: string,
): string {
  const lang = language.slice(0, 2);
  const localized =
    lang === "en" ? announcement.messageEn : lang === "es" ? announcement.messageEs : "";
  return (localized.trim() || announcement.messageFr).trim();
}
