import { NextResponse } from "next/server";
import { getSiteAnnouncement } from "@/lib/infrastructure/supabase/site-announcement";

/** Bandeau d'information public (texte par langue), modifiable dans Admin → Livraison. */
export async function GET() {
  const announcement = await getSiteAnnouncement();
  return NextResponse.json(
    { announcement },
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
      },
    },
  );
}
