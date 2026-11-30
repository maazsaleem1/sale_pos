import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import {
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
import { AppShell, AccessBlocked, formatPKR } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const PAY_METHODS = [
  "CASH",
  "JAZZCASH",
  "EASYPAISA",
  "BANK_TRANSFER",
  "CREDIT",
];

export default function PosPage({ shopAccessOk }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState("");
  const [brandId, setBrandId] = useState("");
  const [cart, setCart] = useState([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [amountPaidNow, setAmountPaidNow] = useState("");
  const [saving, setSaving] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickedProduct, setPickedProduct] = useState(null);
  const [pickColor, setPickColor] = useState("");
  const [pickSize, setPickSize] = useState("");
  const [pickQty, setPickQty] = useState("1");

  const loadProducts = useCallback(async () => {
    const res = await fetch("/api/products?lite=1");
    const data = await res.json();
    setProducts(data.products || []);
  }, []);

  useEffect(() => {
    if (!shopAccessOk) return;
    fetch("/api/brands")
      .then((r) => r.json())
      .then((d) => setBrands(d.brands || []));
    loadProducts();
  }, [shopAccessOk, loadProducts]);

  const productRows = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return products
      .filter((p) => {
        if (brandId && String(p.brandId?._id || p.brandId) !== brandId) {
          return false;
        }
        if (!qq) return true;
        return (
          String(p.productName || "")
            .toLowerCase()
            .includes(qq) ||
          String(p.articleNo || "")
            .toLowerCase()
            .includes(qq)
        );
      })
      .map((p) => {
        const variants = (p.variants || []).filter((v) => v.isActive !== false);
        const totalStock = variants.reduce(
          (s, v) => s + (v.stockQuantity || 0),
          0
        );
        return { ...p, variants, totalStock };
      });
  }, [products, q, brandId]);

  const colorsForPick = useMemo(() => {
    if (!pickedProduct) return [];
    const set = new Set(
      pickedProduct.variants
        .map((v) => v.color)
        .filter((c) => c != null && String(c).trim())
    );
    return [...set];
  }, [pickedProduct]);

  const sizesForPick = useMemo(() => {
    if (!pickedProduct) return [];
    let list = pickedProduct.variants;
    if (pickColor) {
      list = list.filter(
        (v) => String(v.color || "").toLowerCase() === pickColor.toLowerCase()
      );
    }
    const set = new Set(
      list.map((v) => v.size).filter((s) => s != null && s !== "")
    );
    return [...set];
  }, [pickedProduct, pickColor]);

  const matchedVariant = useMemo(() => {
    if (!pickedProduct) return null;
    return (
      pickedProduct.variants.find((v) => {
        const colorOk = pickedProduct.hasColor
          ? String(v.color || "").toLowerCase() ===
            String(pickColor || "").toLowerCase()
          : true;
        const sizeOk = pickedProduct.hasSize
          ? String(v.size || "") === String(pickSize || "")
          : true;
        if (pickedProduct.hasColor && !pickColor) return false;
        if (pickedProduct.hasSize && !pickSize) return false;
        return colorOk && sizeOk;
      }) || null
    );
  }, [pickedProduct, pickColor, pickSize]);

  function openPicker(product) {
    setPickedProduct(product);
    const colors = [
      ...new Set(
        product.variants
          .map((v) => v.color)
          .filter((c) => c != null && String(c).trim())
      ),
    ];
    const sizes = [
      ...new Set(
        product.variants
          .map((v) => v.size)
          .filter((s) => s != null && s !== "")
      ),
    ];
    setPickColor(colors[0] || "");
    setPickSize(sizes[0] || "");
    setPickQty("1");
    setPickerOpen(true);
  }

  function confirmAddVariant() {
    if (!matchedVariant) {
      return toast.error(t("selectColorSize"));
    }
    if (matchedVariant.stockQuantity < 1) {
      return toast.error(t("outOfStock"));
    }
    const qty = Math.max(1, Number(pickQty) || 1);
    if (qty > matchedVariant.stockQuantity) {
      return toast.error(t("notEnoughStock"));
    }
    setCart((prev) => {
      const existing = prev.find(
        (c) => c.productVariantId === String(matchedVariant._id)
      );
      if (existing) {
        const nextQty = existing.quantity + qty;
        if (nextQty > matchedVariant.stockQuantity) {
          toast.error(t("notEnoughStock"));
          return prev;
        }
        return prev.map((c) =>
          c.productVariantId === String(matchedVariant._id)
            ? { ...c, quantity: nextQty }
            : c
        );
      }
      return [
        ...prev,
        {
          productVariantId: String(matchedVariant._id),
          productName: pickedProduct.productName,
          articleNo: pickedProduct.articleNo,
          color: matchedVariant.color,
          size: matchedVariant.size,
          stockQuantity: matchedVariant.stockQuantity,
          originalUnitPrice: matchedVariant.defaultSalePrice,
          finalUnitPrice: "",
          quantity: qty,
        },
      ];
    });
    setPickerOpen(false);
    toast.success(t("addedToCart"));
  }

  function updateCart(id, patch) {
    setCart((prev) =>
      prev.map((c) => (c.productVariantId === id ? { ...c, ...patch } : c))
    );
  }

  function removeCart(id) {
    setCart((prev) => prev.filter((c) => c.productVariantId !== id));
  }

  function parseSalePrice(value) {
    if (value === "" || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  const subtotal = useMemo(
    () =>
      cart.reduce((s, c) => {
        const price = parseSalePrice(c.finalUnitPrice);
        if (price === null) return s;
        return s + c.quantity * price;
      }, 0),
    [cart]
  );
  const total = Math.max(0, subtotal - Number(discountAmount || 0));
  const allPricesEntered = cart.every(
    (c) => parseSalePrice(c.finalUnitPrice) !== null
  );

  async function completeSale() {
    if (!cart.length) return toast.error(t("cartEmpty"));
    const missing = cart.find((c) => parseSalePrice(c.finalUnitPrice) === null);
    if (missing) {
      return toast.error(
        t("enterSalePriceFor", { name: missing.productName })
      );
    }
    if (paymentMethod === "CREDIT" && !customerName.trim()) {
      return toast.error(t("customerRequiredCredit"));
    }
    if (paymentMethod === "CREDIT" && !customerPhone.trim()) {
      return toast.error(t("customerPhoneRequired"));
    }
    const paidNow =
      paymentMethod === "CREDIT" ? Number(amountPaidNow || 0) : 0;
    if (paymentMethod === "CREDIT" && paidNow > total) {
      return toast.error(t("enterPayAmount"));
    }
    setSaving(true);
    const res = await fetch("/api/sales", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: cart.map((c) => ({
          productVariantId: c.productVariantId,
          quantity: c.quantity,
          finalUnitPrice: parseSalePrice(c.finalUnitPrice),
        })),
        discountAmount: Number(discountAmount || 0),
        paymentMethod,
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        customerEmail: customerEmail || undefined,
        amountPaidNow: paidNow,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return toast.error(data.error || "Sale failed");
    toast.success(t("saleCompleted", { invoice: data.sale.invoiceNo }));
    setCart([]);
    setDiscountAmount(0);
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setAmountPaidNow("");
    setPaymentMethod("CASH");
    loadProducts();
    router.push(`/sales/${data.sale._id}`);
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("pos")}>
      <div className="mb-4">
        <p className="text-sm text-muted-foreground">{t("posSubtitle")}</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.45fr_1fr]">
        {/* Catalog */}
        <section className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="border-b border-border bg-muted/30 px-4 py-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  {t("products")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {productRows.length} {t("products").toLowerCase()}
                </p>
              </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_180px]">
              <div className="relative">
                <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  className="h-10 ps-9"
                  placeholder={t("searchProducts")}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                />
              </div>
              <Select
                value={brandId || "__all"}
                onValueChange={(v) =>
                  setBrandId(v === "__all" ? "" : String(v))
                }
              >
                <SelectTrigger className="h-10 w-full">
                  <SelectValue placeholder={t("brand")}>
                    {brandId
                      ? brands.find((b) => String(b._id) === brandId)?.name ||
                        t("brand")
                      : t("allBrands")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all">{t("allBrands")}</SelectItem>
                  {brands.map((b) => (
                    <SelectItem key={String(b._id)} value={String(b._id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="hidden grid-cols-[1fr_72px_88px_110px_88px] gap-3 border-b border-border px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:grid">
            <span>{t("product")}</span>
            <span>{t("variants")}</span>
            <span>{t("stock")}</span>
            <span>{t("price")}</span>
            <span className="text-end">{t("actions")}</span>
          </div>

          <div className="max-h-[62vh] divide-y divide-border overflow-auto">
            {productRows.length === 0 ? (
              <div className="px-4 py-16 text-center">
                <Package className="mx-auto size-8 text-muted-foreground/50" />
                <p className="mt-3 text-sm font-medium text-foreground">
                  {t("noProductsYet")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("noProductsHint")}
                </p>
              </div>
            ) : null}
            {productRows.map((p) => {
              const out = p.totalStock < 1;
              const low = !out && p.totalStock <= 5;
              return (
                <div
                  key={p._id}
                  className="grid grid-cols-1 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40 sm:grid-cols-[1fr_72px_88px_110px_88px]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Package className="size-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {p.productName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {[p.articleNo, p.brandId?.name]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </div>
                  </div>
                  <div className="text-sm tabular-nums text-muted-foreground">
                    <span className="sm:hidden text-xs uppercase tracking-wide">
                      {t("variants")}:{" "}
                    </span>
                    {p.variants.length}
                  </div>
                  <div>
                    <Badge
                      variant={out ? "destructive" : low ? "outline" : "secondary"}
                      className="tabular-nums"
                    >
                      {p.totalStock}
                    </Badge>
                  </div>
                  <div className="text-sm font-semibold tabular-nums" dir="ltr">
                    {formatPKR(p.defaultSalePrice)}
                  </div>
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      disabled={out}
                      className={cn(
                        "min-w-[72px]",
                        !out &&
                          "bg-emerald-600 text-white hover:bg-emerald-600/90"
                      )}
                      onClick={() => openPicker(p)}
                    >
                      <Plus className="size-3.5" />
                      {t("add")}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Cart */}
        <section className="flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="flex items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
            <div className="flex items-center gap-2">
              <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <ShoppingCart className="size-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold">{t("cart")}</h2>
                <p className="text-xs text-muted-foreground">
                  {cart.length} {t("itemsInCart")}
                </p>
              </div>
            </div>
            {cart.length ? (
              <Badge variant="secondary" className="tabular-nums" dir="ltr">
                {formatPKR(total)}
              </Badge>
            ) : null}
          </div>

          <div className="max-h-[36vh] flex-1 space-y-2 overflow-auto p-3">
            {cart.map((c) => {
              const linePrice = parseSalePrice(c.finalUnitPrice);
              return (
                <div
                  key={c.productVariantId}
                  className="rounded-xl border border-border bg-background p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {c.productName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {[c.articleNo, c.color, c.size]
                          .filter(Boolean)
                          .join(" · ") || "—"}
                      </p>
                    </div>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      className="shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950"
                      onClick={() => removeCart(c.productVariantId)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-xs">{t("qty")}</Label>
                      <Input
                        type="number"
                        min={1}
                        className="h-9"
                        value={c.quantity}
                        onChange={(e) =>
                          updateCart(c.productVariantId, {
                            quantity: Math.max(
                              1,
                              Number(e.target.value) || 1
                            ),
                          })
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">{t("salePriceManual")}</Label>
                      <Input
                        type="number"
                        min={0}
                        step="1"
                        inputMode="decimal"
                        className="h-9"
                        placeholder={t("enterPrice")}
                        value={c.finalUnitPrice}
                        onChange={(e) =>
                          updateCart(c.productVariantId, {
                            finalUnitPrice: e.target.value,
                          })
                        }
                      />
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground" dir="ltr">
                    {t("listed")} {formatPKR(c.originalUnitPrice)}
                    {linePrice !== null
                      ? ` · ${formatPKR(c.quantity * linePrice)}`
                      : ` · ${t("typeBargainPrice")}`}
                  </p>
                </div>
              );
            })}
            {!cart.length ? (
              <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                <ShoppingCart className="size-8 text-muted-foreground/40" />
                <p className="mt-3 text-sm text-muted-foreground">
                  {t("noItemsYet")}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("posCartHint")}
                </p>
              </div>
            ) : null}
          </div>

          <div className="space-y-3 border-t border-border bg-muted/20 p-4">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>{t("discount")}</Label>
                <Input
                  type="number"
                  min={0}
                  className="h-9"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("payment")}</Label>
                <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue>
                      {paymentMethod === "CREDIT"
                        ? t("paymentCredit")
                        : paymentMethod}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {PAY_METHODS.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m === "CREDIT" ? t("paymentCredit") : m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label>
                {paymentMethod === "CREDIT"
                  ? t("customerRequired")
                  : t("customerOptional")}
              </Label>
              <Input
                className="h-9"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={
                  paymentMethod === "CREDIT"
                    ? t("customerNameHint")
                    : t("customerName")
                }
              />
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>
                  {paymentMethod === "CREDIT"
                    ? t("customerPhoneRequiredLabel")
                    : t("customerPhone")}
                </Label>
                <Input
                  type="tel"
                  inputMode="tel"
                  className="h-9"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="03XXXXXXXXX"
                  dir="ltr"
                />
              </div>
              <div className="space-y-1">
                <Label>{t("customerEmail")}</Label>
                <Input
                  type="email"
                  className="h-9"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="name@email.com"
                  dir="ltr"
                />
              </div>
            </div>
            {paymentMethod === "CREDIT" ? (
              <>
                <p className="text-xs text-amber-600 dark:text-amber-400">
                  {t("creditHint")}
                </p>
                <div className="space-y-1">
                  <Label>{t("paidNowOptional")}</Label>
                  <Input
                    type="number"
                    min={0}
                    className="h-9"
                    value={amountPaidNow}
                    onChange={(e) => setAmountPaidNow(e.target.value)}
                    placeholder="e.g. 1000"
                  />
                </div>
              </>
            ) : null}
            <div className="space-y-1 rounded-xl border border-border bg-background p-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("subtotal")}</span>
                <span className="tabular-nums" dir="ltr">
                  {formatPKR(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold">
                <span>{t("total")}</span>
                <span className="tabular-nums" dir="ltr">
                  {formatPKR(total)}
                </span>
              </div>
            </div>
            <Button
              className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-600/90"
              disabled={saving || !cart.length || !allPricesEntered}
              onClick={completeSale}
            >
              {saving ? t("saving") : t("completeSale")}
            </Button>
          </div>
        </section>
      </div>

      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>
              {pickedProduct?.productName || t("selectVariant")}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            {pickedProduct?.hasColor ? (
              <div className="space-y-1">
                <Label>{t("color")}</Label>
                <Select value={pickColor} onValueChange={setPickColor}>
                  <SelectTrigger className="w-full">
                    <SelectValue>{pickColor || t("color")}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {colorsForPick.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            {pickedProduct?.hasSize ? (
              <div className="space-y-1">
                <Label>{t("size")}</Label>
                <Select value={pickSize} onValueChange={setPickSize}>
                  <SelectTrigger className="w-full">
                    <SelectValue>{pickSize || t("size")}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {sizesForPick.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : null}
            <div className="space-y-1">
              <Label>{t("qty")}</Label>
              <Input
                type="number"
                min={1}
                value={pickQty}
                onChange={(e) => setPickQty(e.target.value)}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {matchedVariant
                ? `${t("stock")}: ${matchedVariant.stockQuantity} · ${t("price")}: ${formatPKR(matchedVariant.defaultSalePrice)}`
                : t("selectColorSize")}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPickerOpen(false)}>
              {t("cancel")}
            </Button>
            <Button
              type="button"
              disabled={!matchedVariant || matchedVariant.stockQuantity < 1}
              onClick={confirmAddVariant}
            >
              {t("addToCart")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
