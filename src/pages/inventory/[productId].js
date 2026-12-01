import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { toast } from "sonner";
import { ArrowLeft, Minus, Plus } from "lucide-react";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AmountInWords } from "@/components/ui/AmountInWords";

function layersForVariant(v) {
  if (Array.isArray(v.costLayers) && v.costLayers.length) return v.costLayers;
  if (v.stockQuantity > 0) {
    return [
      {
        quantity: v.stockQuantity,
        unitCost: Number(v.purchasePrice || 0),
      },
    ];
  }
  return [];
}

export default function InventoryProductPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const router = useRouter();
  const productId = router.query.productId;
  const [product, setProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [summary, setSummary] = useState(null);
  const [qty, setQty] = useState({});
  const [cost, setCost] = useState({});
  const [paidNow, setPaidNow] = useState({});
  const [supplierId, setSupplierId] = useState("");
  const [suppliers, setSuppliers] = useState([]);
  const [busyId, setBusyId] = useState(null);

  async function load() {
    if (!productId) return;
    const res = await fetch(`/api/inventory?productId=${productId}`);
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Not found");
      return;
    }
    setProduct(data.product);
    setVariants(data.variants || []);
    setSummary(data.summary || null);
    const sid = data.product?.supplierId?._id
      ? String(data.product.supplierId._id)
      : data.product?.supplierId
        ? String(data.product.supplierId)
        : "";
    setSupplierId(sid);
  }

  useEffect(() => {
    if (!shopAccessOk) return;
    fetch("/api/suppliers")
      .then((r) => r.json())
      .then((d) => setSuppliers(d.suppliers || []));
  }, [shopAccessOk]);

  useEffect(() => {
    if (shopAccessOk && productId) load();
  }, [shopAccessOk, productId]);

  async function adjustStock(productVariantId, action) {
    const quantity = Number(qty[productVariantId] || 0);
    const rawCost = cost[productVariantId];
    const hasCost = rawCost !== undefined && String(rawCost).trim() !== "";
    const purchasePrice = hasCost ? Number(rawCost) : null;

    let resolvedAction = action;
    if (
      (action === "add" || action === "setCost") &&
      quantity < 1 &&
      hasCost &&
      Number.isFinite(purchasePrice) &&
      purchasePrice >= 0
    ) {
      resolvedAction = "setCost";
    }

    if (resolvedAction === "setCost") {
      if (!hasCost || !Number.isFinite(purchasePrice) || purchasePrice < 0) {
        return toast.error(t("enterValidCost"));
      }
    } else if (quantity < 1) {
      return toast.error(t("enterQty"));
    }

    if (hasCost && (!Number.isFinite(purchasePrice) || purchasePrice < 0)) {
      return toast.error(t("enterValidCost"));
    }

    const body = {
      productVariantId,
      quantity: resolvedAction === "setCost" ? 0 : quantity,
      action: resolvedAction,
    };
    if (hasCost) body.purchasePrice = purchasePrice;
    if (resolvedAction === "add" && supplierId) {
      body.supplierId = supplierId;
      const rawPaid = paidNow[productVariantId];
      if (rawPaid !== undefined && String(rawPaid).trim() !== "") {
        body.amountPaidNow = Number(rawPaid);
      } else {
        body.amountPaidNow = 0;
      }
    }

    setBusyId(productVariantId);
    try {
      const res = await fetch("/api/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) return toast.error(data.error);

      if (resolvedAction === "setCost") {
        toast.success(
          t("costSetTo", { cost: formatPKR(data.variant?.purchasePrice) }),
        );
      } else if (resolvedAction === "remove") {
        if (body.purchasePrice != null && data.variant?.purchasePrice != null) {
          toast.success(
            t("stockRemovedWithAvg", {
              avg: formatPKR(data.variant.purchasePrice),
            }),
          );
        } else {
          toast.success(t("stockRemoved"));
        }
      } else if (data.purchase) {
        const due = Math.max(
          0,
          Number(data.purchase.total) - Number(data.purchase.amountPaid || 0),
        );
        toast.success(t("supplierCreditCreated", { due: formatPKR(due) }));
      } else if (
        data.variant?.purchasePrice != null &&
        body.purchasePrice != null
      ) {
        toast.success(
          t("stockAddedWithAvg", {
            avg: formatPKR(data.variant.purchasePrice),
          }),
        );
      } else {
        toast.success(t("stockAdded"));
      }

      setQty((q) => ({ ...q, [productVariantId]: "" }));
      setCost((c) => ({ ...c, [productVariantId]: "" }));
      setPaidNow((p) => ({ ...p, [productVariantId]: "" }));
      load();
    } finally {
      setBusyId(null);
    }
  }

  if (!shopAccessOk) return <AccessBlocked />;

  const meta = [
    product?.articleNo,
    product?.brandId?.name,
    product?.supplierId?.name,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <AppShell
      title={product?.productName || t("inventory")}
      actions={
        product ? (
          <Link href={`/products/${product._id}/edit`}>
            <Button>{t("edit")}</Button>
          </Link>
        ) : null
      }
    >
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link href="/inventory">
          <Button variant="outline" size="sm">
            <ArrowLeft className="size-4" />
            {t("back")}
          </Button>
        </Link>
        {meta ? <p className="text-sm text-muted-foreground">{meta}</p> : null}
      </div>

      <div className="mb-4 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label>{t("supplier")}</Label>
          <Select
            value={supplierId || "__none"}
            onValueChange={(v) =>
              setSupplierId(v === "__none" ? "" : String(v))
            }
          >
            <SelectTrigger className="w-full">
              <SelectValue>
                {supplierId
                  ? suppliers.find((s) => String(s._id) === supplierId)?.name ||
                    t("supplier")
                  : t("noSupplier")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">{t("noSupplier")}</SelectItem>
              {suppliers.map((s) => (
                <SelectItem key={String(s._id)} value={String(s._id)}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="self-end text-xs text-muted-foreground sm:pb-2">
          {t("paidToSupplierHint")}
        </p>
      </div>

      {summary ? (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("soldQty")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {summary.soldQty}
              </p>
              <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                {formatPKR(summary.soldRevenue)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("soldCost")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums" dir="ltr">
                {formatPKR(summary.soldCost)}
              </p>
              <p
                className="mt-1 text-xs text-emerald-600 dark:text-emerald-400"
                dir="ltr"
              >
                {t("soldProfit")}: {formatPKR(summary.soldProfit)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("stockLeft")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {summary.remainingQty}
              </p>
              <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                {formatPKR(summary.remainingCostValue)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {t("stockSaleValue")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums" dir="ltr">
                {formatPKR(summary.remainingSaleValue)}
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="space-y-4">
        {variants.map((v) => {
          const layers = layersForVariant(v);
          const variantLabel =
            [v.color, v.size].filter(Boolean).join(" / ") ||
            t("defaultVariant");
          const busy = busyId === v._id;

          return (
            <div
              key={v._id}
              className="overflow-hidden rounded-2xl border border-border bg-card"
            >
              <div className="grid gap-0 lg:grid-cols-[1.1fr_1fr]">
                {/* Stock overview */}
                <div className="space-y-4 border-b border-border p-5 lg:border-b-0 lg:border-e">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium">{variantLabel}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("salePrice")}:{" "}
                        <span dir="ltr">{formatPKR(v.defaultSalePrice)}</span>
                      </p>
                    </div>
                    <Badge variant="secondary" className="tabular-nums">
                      {v.stockQuantity} {t("pcs")}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-muted/40 px-3 py-2.5">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        {t("avgCost")}
                      </p>
                      <p
                        className="mt-1 text-base font-semibold tabular-nums"
                        dir="ltr"
                      >
                        {formatPKR(v.purchasePrice)}
                      </p>
                    </div>
                    <div className="rounded-xl bg-muted/40 px-3 py-2.5">
                      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                        {t("stockCostValue")}
                      </p>
                      <p
                        className="mt-1 text-base font-semibold tabular-nums"
                        dir="ltr"
                      >
                        {formatPKR(v.stockCostValue)}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="mb-2 text-xs font-medium text-muted-foreground">
                      {t("stockByCost")}
                    </p>
                    {layers.length ? (
                      <div className="flex flex-wrap gap-2">
                        {layers.map((layer) => (
                          <button
                            key={`${layer.unitCost}-${layer.quantity}`}
                            type="button"
                            className="rounded-full border border-border bg-background px-3 py-1 text-xs tabular-nums transition hover:border-emerald-500/40 hover:bg-emerald-500/5"
                            title={t("useThisCostHint")}
                            onClick={() => {
                              setQty((q) => ({
                                ...q,
                                [v._id]: String(layer.quantity),
                              }));
                              setCost((c) => ({
                                ...c,
                                [v._id]: String(layer.unitCost),
                              }));
                            }}
                          >
                            {layer.quantity} @ {formatPKR(layer.unitCost)}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">—</p>
                    )}
                  </div>
                </div>

                {/* Adjust panel */}
                <div className="flex flex-col justify-between gap-4 p-5">
                  <div>
                    <p className="text-sm font-medium">{t("adjustStock")}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {t("stockAdjustShort")}
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor={`qty-${v._id}`}>{t("qty")}</Label>
                      <Input
                        id={`qty-${v._id}`}
                        type="number"
                        min={1}
                        placeholder="e.g. 30"
                        value={qty[v._id] || ""}
                        onChange={(e) =>
                          setQty((q) => ({ ...q, [v._id]: e.target.value }))
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`cost-${v._id}`}>{t("newCost")}</Label>
                      <Input
                        id={`cost-${v._id}`}
                        type="number"
                        min={0}
                        step="0.01"
                        placeholder="e.g. 800"
                        title={t("newCostHint")}
                        value={cost[v._id] ?? ""}
                        onChange={(e) =>
                          setCost((c) => ({ ...c, [v._id]: e.target.value }))
                        }
                      />
                      <AmountInWords value={cost[v._id]} />
                    </div>
                    {supplierId ? (
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor={`paid-${v._id}`}>
                          {t("paidToSupplierNow")}
                        </Label>
                        <Input
                          id={`paid-${v._id}`}
                          type="number"
                          min={0}
                          placeholder="0"
                          title={t("paidToSupplierHint")}
                          value={paidNow[v._id] ?? ""}
                          onChange={(e) =>
                            setPaidNow((p) => ({
                              ...p,
                              [v._id]: e.target.value,
                            }))
                          }
                          dir="ltr"
                        />
                        <AmountInWords value={paidNow[v._id]} />
                      </div>
                    ) : null}
                  </div>

                  <div className="grid gap-2 sm:grid-cols-3">
                    <Button
                      disabled={busy}
                      onClick={() => adjustStock(v._id, "add")}
                    >
                      <Plus className="size-4" />
                      {t("add")}
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy || (v.stockQuantity || 0) < 1}
                      onClick={() => adjustStock(v._id, "remove")}
                    >
                      <Minus className="size-4" />
                      {t("remove")}
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={busy}
                      title={t("setCostHint")}
                      onClick={() => adjustStock(v._id, "setCost")}
                    >
                      {t("setCost")}
                    </Button>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {t("setCostHint")}
                  </p>
                </div>
              </div>
            </div>
          );
        })}

        {!variants.length ? (
          <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
            {t("noProductsYet")}
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
