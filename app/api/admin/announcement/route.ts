import { NextResponse } from "next/server";
import type { SiteAnnouncement } from "@/lib/domain/site-announcement";
import { requireAdminFromRequest } from "@/lib/infrastructure/supabase/admin-auth";
import {
  getSiteAnnouncement,
  saveSiteAnnouncement,
} from "@/lib/infrastructure/supabase/site-announcement";

const MAX_LENGTH = 280;

/** Lit le bandeau d'information (admin). */
export async function GET(request: Request) {
  const auth = await requireAdminFromRequest(request);
  if ("error" in auth) return auth.error;
  return NextResponse.json({ announcement: await getSiteAnnouncement() });
}

/** Enregistre le bandeau d'information : activation + message FR (obligatoire si actif), EN et ES. */
export async function PUT(request: Request) {
  const auth = await requireAdminFromRequest(request);
  if ("error" in auth) return auth.error;

  const body = (await request.json()) as Partial<SiteAnnouncement>;
  const clean = (value: unknown) => String(value ?? "").trim().slice(0, MAX_LENGTH);
  const input: SiteAnnouncement = {
    enabled: Boolean(body.enabled),
    messageFr: clean(body.messageFr),
    messageEn: clean(body.messageEn),
    messageEs: clean(body.messageEs),
  };
  if (input.enabled && !input.messageFr) {
    return NextResponse.json({ error: "message_required" }, { status: 400 });
  }

  const saved = await saveSiteAnnouncement(input);
  if (!saved) {
    return NextResponse.json({ error: "Save failed" }, { status: 500 });
  }
  return NextResponse.json({ announcement: saved });
}
