import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  PackagePlus,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { cn } from "@/lib/utils";

export default function ProductsPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    const res = await fetch("/api/products");
    const d = await res.json();
    setProducts(d.products || []);
    setLoading(false);
  }

  useEffect(() => {
    if (!shopAccessOk) return;
    load();
  }, [shopAccessOk]);

  async function confirmDelete() {
    if (!deleteId) return;
    setDeleting(true);
    const res = await fetch(`/api/products?id=${deleteId}`, {
      method: "DELETE",
    });
    const data = await res.json();
    setDeleting(false);
    if (!res.ok) return toast.error(data.error);
    setDeleteId(null);
    toast.success(t("productDeleted"));
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

  const deletingProduct = products.find((p) => p._id === deleteId);

  return (
    <AppShell
      title={t("products")}
      actions={
        <Link href="/products/create">
          <Button
            type="button"
            className="bg-emerald-600 text-white hover:bg-emerald-500"
          >
            <PackagePlus className="size-4" />
            {t("addProduct")}
          </Button>
        </Link>
      }
    >
      <div className="mb-3 hidden overflow-hidden rounded-xl border border-border bg-muted/40 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground lg:grid lg:grid-cols-[minmax(220px,1.4fr)_minmax(140px,1fr)_minmax(110px,0.8fr)_minmax(150px,1fr)_minmax(150px,1fr)_minmax(130px,0.9fr)_88px] lg:gap-4">
        <span>{t("product")}</span>
        <span>{t("stock")}</span>
        <span>{t("price")}</span>
        <span>{t("costValue")}</span>
        <span>{t("collections")}</span>
        <span>{t("pnl")}</span>
        <span className="text-end">{t("actions")}</span>
      </div>

      {loading ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          {t("loading")}
        </p>
      ) : null}

      {!loading && products.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-16 text-center">
          <p className="text-sm font-medium text-foreground">
            {t("noProductsYet")}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("noProductsHint")}
          </p>
          <Link href="/products/create" className="mt-4 inline-block">
            <Button type="button" variant="outline">
              {t("createProduct")}
            </Button>
          </Link>
        </div>
      ) : null}

      <div className="space-y-3">
        {products.map((p) => {
          const s = p.stats || {};
          const brand = p.brandId?.name;
          const category = p.categoryId?.name;
          const meta = [brand, p.articleNo || category]
            .filter(Boolean)
            .join(" · ");
          const variantLabel =
            p.variants?.length === 1
              ? [
                  p.variants[0].color,
                  p.variants[0].size,
                  s.stockLeft != null ? String(s.stockLeft) : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || t("oneVariant")
              : t("variantsCount", { count: p.variants?.length || 0 });

          const collectionBadge =
            s.collectionStatus === "PAID"
              ? t("paid")
              : s.collectionStatus === "PARTIAL"
                ? t("partial")
                : s.collectionStatus === "UNPAID"
                  ? t("unpaid")
                  : t("notSoldYet");

          const capitalRecovered = !!s.capitalRecovered;
          const capitalLeft = Number(s.capitalLeft || 0);

          return (
            <div
              key={p._id}
              className="rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:bg-muted/20"
            >
              <div className="grid gap-4 lg:grid-cols-[minmax(220px,1.4fr)_minmax(140px,1fr)_minmax(110px,0.8fr)_minmax(150px,1fr)_minmax(150px,1fr)_minmax(130px,0.9fr)_88px] lg:items-center lg:gap-4">
                {/* Product */}
                <div className="flex gap-3">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                    <Package className="size-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-foreground">
                      {p.productName}
                    </p>
                    {meta ? (
                      <p className="truncate text-xs text-muted-foreground">
                        {meta}
                      </p>
                    ) : null}
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant="secondary" className="font-normal">
                        {variantLabel}
                      </Badge>
                      {!p.isActive ? (
                        <Badge variant="outline">{t("off")}</Badge>
                      ) : null}
                    </div>
                  </div>
                </div>

                {/* Stock */}
                <div>
                  <p className="text-lg font-semibold tabular-nums tracking-tight">
                    {s.stockLeft ?? 0}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      {t("onHand")}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {t("received")} {s.receivedQty ?? 0} — {t("sold")}{" "}
                    {s.soldQty ?? 0}
                  </p>
                </div>

                {/* Price */}
                <div>
                  <p className="text-base font-semibold tabular-nums" dir="ltr">
                    {formatPKR(s.salePrice ?? p.defaultSalePrice)}
                  </p>
                  <p
                    className="text-xs text-muted-foreground tabular-nums"
                    dir="ltr"
                  >
                    {t("cost")} {formatPKR(s.unitCost)}
                  </p>
                </div>

                {/* Cost value */}
                <div className="space-y-1.5">
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      {t("onHand")}
                    </p>
                    <p
                      className="text-base font-semibold tabular-nums text-sky-600 dark:text-sky-400"
                      dir="ltr"
                    >
                      {formatPKR(s.onHandValue)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-muted-foreground">
                      {t("actualCost")}
                    </p>
                    <p className="text-sm font-semibold tabular-nums" dir="ltr">
                      {formatPKR(s.actualCost)}
                    </p>
                    <p className="text-[10px] text-muted-foreground tabular-nums" dir="ltr">
                      {s.receivedQty || 0} pcs × {formatPKR(s.unitCost)}
                    </p>
                  </div>
                </div>

                {/* Collections */}
                <div>
                  {s.soldQty > 0 ? (
                    <>
                      <Badge
                        variant={
                          s.collectionStatus === "PAID"
                            ? "secondary"
                            : s.collectionStatus === "PARTIAL"
                              ? "outline"
                              : "destructive"
                        }
                        className="mb-1"
                      >
                        {collectionBadge}
                      </Badge>
                      <p className="text-base font-semibold tabular-nums" dir="ltr">
                        {formatPKR(s.collected)}
                      </p>
                      <p className="text-xs text-muted-foreground tabular-nums">
                        {s.soldQty} {t("sold").toLowerCase()}
                        {s.due > 0 ? (
                          <>
                            {" · "}
                            <span className="font-medium text-amber-700 dark:text-amber-400">
                              {t("due")} {formatPKR(s.due)}
                            </span>
                          </>
                        ) : null}
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      {t("notSoldYet")}
                    </p>
                  )}
                </div>

                {/* P&L */}
                <div>
                  {capitalRecovered ? (
                    <>
                      <p
                        className="text-base font-semibold tabular-nums text-emerald-600 dark:text-emerald-400"
                        dir="ltr"
                      >
                        {formatPKR(Math.abs(capitalLeft))}
                      </p>
                      <p className="text-xs text-emerald-600 dark:text-emerald-400">
                        {t("profitSoFar")}
                      </p>
                    </>
                  ) : (
                    <>
                      <p
                        className={cn(
                          "text-base font-semibold tabular-nums",
                          capitalLeft > 0
                            ? "text-rose-700 dark:text-rose-400"
                            : "text-muted-foreground"
                        )}
                        dir="ltr"
                      >
                        {capitalLeft > 0
                          ? `-${formatPKR(capitalLeft)}`
                          : formatPKR(0)}
                      </p>
                      <p className="text-xs text-rose-700/80 dark:text-rose-400/80">
                        {t("capitalLeft")}
                      </p>
                    </>
                  )}
                </div>

                {/* Actions */}
                <div className="flex justify-end">
                  <div className="inline-flex overflow-hidden rounded-lg border border-border bg-background">
                    <Link href={`/products/${p._id}/edit`}>
                      <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="rounded-none"
                        title={t("edit")}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                    </Link>
                    <div className="w-px self-stretch bg-border" />
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      className="rounded-none text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950"
                      title={t("delete")}
                      onClick={() => setDeleteId(p._id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteId(null);
        }}
        title={t("confirmDeleteProduct")}
        description={
          deletingProduct
            ? t("deleteProductBody", {
                name: deletingProduct.productName,
              })
            : t("confirmDeleteProduct")
        }
        confirmLabel={t("delete")}
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
