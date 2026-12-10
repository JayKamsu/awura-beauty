"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { AdminEmptyState } from "@/features/admin/components/admin-empty-state";
import { AdminFeedback } from "@/features/admin/components/admin-feedback";
import { AdminModal } from "@/features/admin/components/admin-modal";
import { AdminPageHeader } from "@/features/admin/components/admin-page-header";
import { ConfirmDeleteButton } from "@/features/admin/components/confirm-delete-button";
import { useAdminFetch } from "@/features/admin/lib/admin-fetch";
import { normalizePromoCode } from "@/lib/domain/promo-code";
import { useActionLock } from "@/lib/hooks/use-action-lock";
import type { PromoCodeWithUsage } from "@/lib/infrastructure/supabase/promo-codes";
import type { ProductRow } from "@/lib/infrastructure/supabase/types";

type PromoForm = {
  id: string;
  code: string;
  percentOff: string;
  allProducts: boolean;
  productIds: string[];
  active: boolean;
  startsAt: string;
  endsAt: string;
  maxUses: string;
};

const emptyForm: PromoForm = {
  id: "",
  code: "",
  percentOff: "10",
  allProducts: false,
  productIds: [],
  active: true,
  startsAt: "",
  endsAt: "",
  maxUses: "",
};

const fieldClass =
  "min-h-11 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-accent";

/** Convertit une date ISO en valeur pour un champ `date` (jour local). */
function toDateInput(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Statut affiché d'un code : actif, programmé, expiré, épuisé ou désactivé. */
function promoState(promo: PromoCodeWithUsage, now: Date) {
  if (!promo.active) return "disabled";
  if (promo.startsAt && new Date(promo.startsAt) > now) return "scheduled";
  if (promo.endsAt && new Date(promo.endsAt) < now) return "expired";
  if (promo.maxUses !== null && promo.usedCount >= promo.maxUses) return "exhausted";
  return "live";
}

/** Panneau admin des codes promo : création, modification, ciblage produits et suivi des utilisations. */
export function AdminPromoCodesPanel() {
  const { t, i18n } = useTranslation();
  const adminFetch = useAdminFetch();
  const { locked: pending, run } = useActionLock();
  const [promos, setPromos] = useState<PromoCodeWithUsage[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [form, setForm] = useState<PromoForm>(emptyForm);
  const [modalOpen, setModalOpen] = useState(false);
  const [productQuery, setProductQuery] = useState("");
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);

  const load = useCallback(async () => {
    const [promosRes, productsRes] = await Promise.all([
      adminFetch("/api/admin/promo-codes"),
      adminFetch("/api/admin/products"),
    ]);
    const promosJson = (await promosRes.json()) as { promoCodes?: PromoCodeWithUsage[] };
    const productsJson = (await productsRes.json()) as { products?: ProductRow[] };
    setPromos(promosJson.promoCodes ?? []);
    setProducts(productsJson.products ?? []);
    setLoaded(true);
  }, [adminFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const productName = useMemo(
    () => new Map(products.map((product) => [product.id, product.name])),
    [products],
  );

  const visibleProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(q) || product.category.toLowerCase().includes(q),
    );
  }, [products, productQuery]);

  const openCreate = () => {
    setForm(emptyForm);
    setProductQuery("");
    setModalOpen(true);
  };

  const openEdit = (promo: PromoCodeWithUsage) => {
    setForm({
      id: promo.id,
      code: promo.code,
      percentOff: String(promo.percentOff),
      allProducts: promo.productIds.length === 0,
      productIds: promo.productIds,
      active: promo.active,
      startsAt: toDateInput(promo.startsAt),
      endsAt: toDateInput(promo.endsAt),
      maxUses: promo.maxUses === null ? "" : String(promo.maxUses),
    });
    setProductQuery("");
    setModalOpen(true);
  };

  const errorMessage = (code?: string) => {
    const key = `admin.promos.errors.${code}`;
    const label = code ? t(key) : "";
    return label && label !== key ? label : t("admin.saveError");
  };

  const persist = async (body: Record<string, unknown>) => {
    const res = await adminFetch("/api/admin/promo-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json()) as { error?: string };
    return res.ok ? null : errorMessage(json.error);
  };

  const save = () => {
    void run(async () => {
      setFeedback(null);
      if (!form.allProducts && form.productIds.length === 0) {
        setFeedback({ tone: "error", message: t("admin.promos.errors.no_products") });
        return;
      }
      const error = await persist({
        id: form.id || undefined,
        code: form.code,
        percentOff: Number(form.percentOff),
        productIds: form.allProducts ? [] : form.productIds,
        active: form.active,
        // Début à 00:00 et fin à 23:59 (heure locale) pour couvrir les journées choisies.
        startsAt: form.startsAt ? new Date(`${form.startsAt}T00:00:00`).toISOString() : null,
        endsAt: form.endsAt ? new Date(`${form.endsAt}T23:59:59`).toISOString() : null,
        maxUses: form.maxUses.trim() ? Number(form.maxUses) : null,
      });
      if (error) {
        setFeedback({ tone: "error", message: error });
        return;
      }
      setModalOpen(false);
      setFeedback({ tone: "success", message: t("admin.saveSuccess") });
      await load();
    });
  };

  const toggleActive = async (promo: PromoCodeWithUsage) => {
    const error = await persist({ ...promo, active: !promo.active });
    setFeedback(
      error ? { tone: "error", message: error } : { tone: "success", message: t("admin.saveSuccess") },
    );
    await load();
  };

  const remove = async (id: string) => {
    const res = await adminFetch(`/api/admin/promo-codes?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    setFeedback(
      res.ok
        ? { tone: "success", message: t("admin.deleteSuccess") }
        : { tone: "error", message: t("admin.deleteError") },
    );
    await load();
  };

  const dateFmt = new Intl.DateTimeFormat(i18n.language, { day: "numeric", month: "short" });
  const now = new Date();

  const stateStyles: Record<string, string> = {
    live: "bg-primary/10 text-primary",
    scheduled: "bg-accent/15 text-accent",
    expired: "bg-background-alt text-muted",
    exhausted: "bg-background-alt text-muted",
    disabled: "bg-background-alt text-muted",
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 pb-24 md:px-6 md:py-10">
      <AdminPageHeader
        title={t("admin.promos.title")}
        subtitle={t("admin.promos.subtitle")}
        actions={
          <Button type="button" className="w-full sm:w-auto" onClick={openCreate}>
            + {t("admin.promos.create")}
          </Button>
        }
      />

      {feedback && !modalOpen ? (
        <AdminFeedback tone={feedback.tone} message={feedback.message} />
      ) : null}

      {!loaded ? (
        <p className="text-muted">{t("admin.loading")}</p>
      ) : promos.length === 0 ? (
        <AdminEmptyState message={t("admin.promos.empty")} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {promos.map((promo) => {
            const state = promoState(promo, now);
            const targets = promo.productIds.length
              ? promo.productIds.map((id) => productName.get(id) ?? "—")
              : null;
            return (
              <li
                key={promo.id}
                className="flex flex-col gap-3 rounded-2xl border border-border bg-background p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-lg font-semibold tracking-wider text-primary">
                      {promo.code}
                    </p>
                    <p className="text-sm text-muted">
                      {t("admin.promos.percentLabel", { percent: promo.percentOff })}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${stateStyles[state]}`}
                  >
                    {t(`admin.promos.state.${state}`)}
                  </span>
                </div>

                <p className="text-sm text-primary">
                  {targets ? (
                    <>
                      <span className="text-muted">{t("admin.promos.appliesTo")} </span>
                      {targets.join(", ")}
                    </>
                  ) : (
                    <span className="text-muted">{t("admin.promos.allProducts")}</span>
                  )}
                </p>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
                  <span>
                    {promo.maxUses !== null
                      ? t("admin.promos.usesOf", { used: promo.usedCount, max: promo.maxUses })
                      : t("admin.promos.uses", { count: promo.usedCount })}
                  </span>
                  {promo.startsAt || promo.endsAt ? (
                    <span>
                      {promo.startsAt ? dateFmt.format(new Date(promo.startsAt)) : "…"} →{" "}
                      {promo.endsAt
                        ? dateFmt.format(new Date(promo.endsAt))
                        : t("admin.promos.noEnd")}
                    </span>
                  ) : null}
                </div>

                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  <Button type="button" variant="ghost" size="md" onClick={() => openEdit(promo)}>
                    {t("admin.edit")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="md"
                    onClick={() => void toggleActive(promo)}
                  >
                    {promo.active ? t("admin.promos.disable") : t("admin.promos.enable")}
                  </Button>
                  <ConfirmDeleteButton
                    label={t("admin.delete")}
                    confirmMessage={t("admin.promos.confirmDelete", { code: promo.code })}
                    onConfirm={() => remove(promo.id)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {modalOpen ? (
        <AdminModal
          title={form.id ? form.code : t("admin.promos.create")}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <Button
                type="button"
                variant="ghost"
                className="w-full sm:w-auto"
                onClick={() => setModalOpen(false)}
              >
                {t("admin.cancel")}
              </Button>
              <Button
                type="button"
                pending={pending}
                className="w-full sm:w-auto"
                disabled={!form.code.trim() || !form.percentOff}
                onClick={save}
              >
                {pending ? t("admin.saving") : t("admin.save")}
              </Button>
            </>
          }
        >
          <div className="space-y-5">
            {feedback?.tone === "error" ? (
              <AdminFeedback tone="error" message={feedback.message} />
            ) : null}

            <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-muted">{t("admin.promos.code")}</span>
                <input
                  className={`${fieldClass} font-mono uppercase tracking-wider`}
                  value={form.code}
                  maxLength={32}
                  placeholder="NOEL15"
                  autoComplete="off"
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, code: normalizePromoCode(e.target.value) }))
                  }
                />
                <span className="block text-xs text-muted">{t("admin.promos.codeHint")}</span>
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-muted">{t("admin.promos.percent")}</span>
                <div className="relative">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    step="1"
                    inputMode="decimal"
                    className={`${fieldClass} pr-8`}
                    value={form.percentOff}
                    onChange={(e) => setForm((prev) => ({ ...prev, percentOff: e.target.value }))}
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted">
                    %
                  </span>
                </div>
              </label>
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm font-medium text-muted">
                {t("admin.promos.productsTitle")}
              </legend>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-background-alt p-1">
                {([false, true] as const).map((all) => (
                  <button
                    key={String(all)}
                    type="button"
                    aria-pressed={form.allProducts === all}
                    onClick={() => setForm((prev) => ({ ...prev, allProducts: all }))}
                    className={`min-h-10 rounded-lg text-sm transition ${
                      form.allProducts === all
                        ? "bg-background text-primary shadow-sm"
                        : "text-muted hover:text-primary"
                    }`}
                  >
                    {all ? t("admin.promos.allProducts") : t("admin.promos.someProducts")}
                  </button>
                ))}
              </div>
              {!form.allProducts ? (
                <div className="space-y-2">
                  <input
                    className={fieldClass}
                    placeholder={t("admin.promos.searchProducts")}
                    value={productQuery}
                    onChange={(e) => setProductQuery(e.target.value)}
                  />
                  <p className="text-xs text-muted">
                    {t("admin.promos.selectedCount", { count: form.productIds.length })}
                  </p>
                  <ul className="max-h-64 divide-y divide-border overflow-y-auto rounded-xl border border-border">
                    {visibleProducts.map((product) => {
                      const checked = form.productIds.includes(product.id);
                      return (
                        <li key={product.id}>
                          <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 text-sm hover:bg-background-alt/60">
                            <input
                              type="checkbox"
                              className="size-5 shrink-0"
                              checked={checked}
                              onChange={(e) =>
                                setForm((prev) => ({
                                  ...prev,
                                  productIds: e.target.checked
                                    ? [...prev.productIds, product.id]
                                    : prev.productIds.filter((id) => id !== product.id),
                                }))
                              }
                            />
                            <span className="relative size-9 shrink-0 overflow-hidden rounded-lg bg-background-alt">
                              {product.image_url ? (
                                <Image
                                  src={product.image_url}
                                  alt=""
                                  fill
                                  sizes="36px"
                                  className="object-cover"
                                />
                              ) : null}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-primary">
                              {product.name}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : null}
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-muted">{t("admin.promos.startsAt")}</span>
                <input
                  type="date"
                  className={fieldClass}
                  value={form.startsAt}
                  max={form.endsAt || undefined}
                  onChange={(e) => setForm((prev) => ({ ...prev, startsAt: e.target.value }))}
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-muted">{t("admin.promos.endsAt")}</span>
                <input
                  type="date"
                  className={fieldClass}
                  value={form.endsAt}
                  min={form.startsAt || undefined}
                  onChange={(e) => setForm((prev) => ({ ...prev, endsAt: e.target.value }))}
                />
              </label>
              <label className="block space-y-1 text-sm">
                <span className="font-medium text-muted">{t("admin.promos.maxUses")}</span>
                <input
                  type="number"
                  min={1}
                  inputMode="numeric"
                  placeholder="∞"
                  className={fieldClass}
                  value={form.maxUses}
                  onChange={(e) => setForm((prev) => ({ ...prev, maxUses: e.target.value }))}
                />
              </label>
            </div>
            <p className="-mt-2 text-xs text-muted">{t("admin.promos.optionalHint")}</p>

            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                className="size-5"
                checked={form.active}
                onChange={(e) => setForm((prev) => ({ ...prev, active: e.target.checked }))}
              />
              <span className="text-primary">{t("admin.promos.activeLabel")}</span>
            </label>
          </div>
        </AdminModal>
      ) : null}
    </main>
  );
}
