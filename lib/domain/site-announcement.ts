/** Bandeau d'information affiché en haut du site, avec un message par langue. */
export type SiteAnnouncement = {
  enabled: boolean;
  messageFr: string;
  messageEn: string;
  messageEs: string;
};

/** Valeur par défaut quand rien n'est configuré : bandeau désactivé. */
export const DEFAULT_SITE_ANNOUNCEMENT: SiteAnnouncement = {
  enabled: false,
  messageFr: "",
  messageEn: "",
  messageEs: "",
};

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
