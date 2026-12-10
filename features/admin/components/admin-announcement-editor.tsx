"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { useAdminFetch } from "@/features/admin/lib/admin-fetch";
import {
  DEFAULT_SITE_ANNOUNCEMENT,
  type SiteAnnouncement,
} from "@/lib/domain/site-announcement";
import { useActionLock } from "@/lib/hooks/use-action-lock";

const MAX_LENGTH = 280;

const PLACEMENTS = ["showBanner", "showEntryCard", "showCheckout"] as const;

/** Date ISO → valeur d'un champ `date` (jour local). */
function toDateInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}
const fieldClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent";

/** Éditeur admin du bandeau d'information affiché en haut du site (ex. délais de livraison). */
export function AdminAnnouncementEditor() {
  const { t } = useTranslation();
  const adminFetch = useAdminFetch();
  const { locked: pending, run } = useActionLock();
  const [form, setForm] = useState<SiteAnnouncement>(DEFAULT_SITE_ANNOUNCEMENT);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch("/api/admin/announcement");
      const json = (await res.json()) as { announcement?: SiteAnnouncement };
      if (json.announcement) setForm(json.announcement);
    } finally {
      setLoading(false);
    }
  }, [adminFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = () => {
    void run(async () => {
      setFeedback(null);
      const res = await adminFetch("/api/admin/announcement", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as {
        announcement?: SiteAnnouncement;
        error?: string;
      };
      if (!res.ok || !json.announcement) {
        setFeedback({
          tone: "error",
          message:
            json.error === "message_required"
              ? t("admin.announcement.messageRequired")
              : t("admin.saveError"),
        });
        return;
      }
      setForm(json.announcement);
      setFeedback({ tone: "success", message: t("admin.announcement.saved") });
    });
  };

  const messageField = (
    key: "messageFr" | "messageEn" | "messageEs",
    label: string,
    hint?: string,
  ) => (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-muted">{label}</span>
      <textarea
        rows={2}
        maxLength={MAX_LENGTH}
        className={fieldClass}
        value={form[key]}
        onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.value }))}
      />
      <span className="flex justify-between gap-3 text-xs text-muted">
        <span>{hint}</span>
        <span className="tabular-nums">
          {form[key].length}/{MAX_LENGTH}
        </span>
      </span>
    </label>
  );

  return (
    <section className="space-y-4 rounded-2xl border border-border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-xl text-primary">{t("admin.announcement.title")}</h2>
          <p className="mt-0.5 text-sm text-muted">{t("admin.announcement.subtitle")}</p>
        </div>
        <label className="flex min-h-11 items-center gap-2 text-sm text-primary">
          <input
            type="checkbox"
            className="size-5"
            checked={form.enabled}
            disabled={loading}
            onChange={(e) => setForm((prev) => ({ ...prev, enabled: e.target.checked }))}
          />
          {t("admin.announcement.enabled")}
        </label>
      </div>

      {loading ? (
        <p className="text-sm text-muted">{t("admin.loading")}</p>
      ) : (
        <>
          {form.enabled && form.endsAt && new Date(form.endsAt) <= new Date() ? (
            <p className="rounded-xl bg-background-alt px-3 py-2 text-sm text-muted">
              {t("admin.announcement.expired")}
            </p>
          ) : null}
          {form.enabled && form.messageFr.trim() ? (
            <div>
              <p className="mb-1 text-xs uppercase tracking-wide text-muted">
                {t("admin.announcement.preview")}
              </p>
              <p className="rounded-xl bg-accent px-4 py-2.5 text-center text-sm font-medium tracking-wide text-background">
                {form.messageFr}
              </p>
            </div>
          ) : null}
          {messageField("messageFr", t("admin.announcement.messageFr"))}
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-muted">
              {t("admin.announcement.placementsTitle")}
            </legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {PLACEMENTS.map((key) => (
                <label
                  key={key}
                  className={`flex min-h-12 cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition ${
                    form[key] ? "border-primary bg-primary/5" : "border-border"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 shrink-0"
                    checked={form[key]}
                    onChange={(e) => setForm((prev) => ({ ...prev, [key]: e.target.checked }))}
                  />
                  <span>
                    <span className="block font-medium text-primary">
                      {t(`admin.announcement.placements.${key}`)}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {t(`admin.announcement.placements.${key}Hint`)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <label className="block space-y-1 text-sm sm:max-w-xs">
            <span className="font-medium text-muted">{t("admin.announcement.endsAt")}</span>
            <input
              type="date"
              className={fieldClass}
              value={toDateInput(form.endsAt)}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  endsAt: e.target.value
                    ? new Date(`${e.target.value}T00:00:00`).toISOString()
                    : null,
                }))
              }
            />
            <span className="block text-xs text-muted">{t("admin.announcement.endsAtHint")}</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {messageField(
              "messageEn",
              t("admin.announcement.messageEn"),
              t("admin.announcement.translationHint"),
            )}
            {messageField(
              "messageEs",
              t("admin.announcement.messageEs"),
              t("admin.announcement.translationHint"),
            )}
          </div>
          {feedback ? <AdminFeedback tone={feedback.tone} message={feedback.message} /> : null}
          <Button type="button" pending={pending} onClick={save}>
            {pending ? t("admin.saving") : t("admin.announcement.save")}
          </Button>
        </>
      )}
    </section>
  );
}
