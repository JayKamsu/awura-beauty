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
