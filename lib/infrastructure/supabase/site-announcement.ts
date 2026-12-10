import {
  DEFAULT_SITE_ANNOUNCEMENT,
  type SiteAnnouncement,
} from "@/lib/domain/site-announcement";
import {
  createAdminSupabaseClient,
  createSupabaseClient,
} from "@/lib/infrastructure/supabase/client";

function mapRow(row: Record<string, unknown>): SiteAnnouncement {
  return {
    enabled: Boolean(row.enabled),
    messageFr: String(row.message_fr ?? ""),
    messageEn: String(row.message_en ?? ""),
    messageEs: String(row.message_es ?? ""),
    showBanner: row.show_banner !== false,
    showEntryCard: row.show_entry_card !== false,
    showCheckout: row.show_checkout !== false,
    endsAt: row.ends_at ? String(row.ends_at) : null,
  };
}

/** Lit le bandeau d'information ; renvoie un bandeau désactivé si la table est absente ou vide. */
export async function getSiteAnnouncement(): Promise<SiteAnnouncement> {
  const supabase = createAdminSupabaseClient() ?? createSupabaseClient();
  if (!supabase) return DEFAULT_SITE_ANNOUNCEMENT;
  const { data, error } = await supabase
    .from("site_announcement")
    .select("*")
    .eq("id", "default")
    .maybeSingle();
  if (error || !data) return DEFAULT_SITE_ANNOUNCEMENT;
  return mapRow(data as Record<string, unknown>);
}

/** Enregistre le bandeau d'information (admin, service_role requis). */
export async function saveSiteAnnouncement(
  input: SiteAnnouncement,
): Promise<SiteAnnouncement | null> {
  const supabase = createAdminSupabaseClient();
  if (!supabase) return null;
  const { error } = await supabase.from("site_announcement").upsert({
    id: "default",
    enabled: input.enabled,
    message_fr: input.messageFr.trim(),
    message_en: input.messageEn.trim(),
    message_es: input.messageEs.trim(),
    show_banner: input.showBanner,
    show_entry_card: input.showEntryCard,
    show_checkout: input.showCheckout,
    ends_at: input.endsAt,
    updated_at: new Date().toISOString(),
  });
  if (error) return null;
  return getSiteAnnouncement();
}
