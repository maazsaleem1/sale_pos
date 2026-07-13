import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import { AppShell, AccessBlocked, formatPKR } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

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
    const res = await fetch("/api/products");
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
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              placeholder={t("searchProducts")}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <Select
              value={brandId || "__all"}
              onValueChange={(v) => setBrandId(v === "__all" ? "" : String(v))}
            >
              <SelectTrigger className="w-full">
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

          <div className="max-h-[60vh] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("product")}</TableHead>
                  <TableHead>{t("variants")}</TableHead>
                  <TableHead>{t("stock")}</TableHead>
                  <TableHead>{t("price")}</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {productRows.map((p) => (
                  <TableRow key={p._id}>
                    <TableCell>
                      <div className="font-medium">{p.productName}</div>
                      <div className="text-xs text-muted-foreground">
                        {p.articleNo || "-"}
                        {p.brandId?.name ? ` / ${p.brandId.name}` : ""}
                      </div>
                    </TableCell>
                    <TableCell>{p.variants.length}</TableCell>
                    <TableCell className="tabular-nums">{p.totalStock}</TableCell>
                    <TableCell>{formatPKR(p.defaultSalePrice)}</TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        disabled={p.totalStock < 1}
                        onClick={() => openPicker(p)}
                      >
                        {t("add")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        <div className="space-y-3 rounded-lg border border-border bg-card p-4">
          <h2 className="text-sm font-semibold">{t("cart")}</h2>
          <div className="max-h-[40vh] space-y-3 overflow-auto">
            {cart.map((c) => (
              <div
                key={c.productVariantId}
                className="rounded-md border border-border p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">{c.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.articleNo || "-"} / {c.color || "-"} / {c.size || "-"}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => removeCart(c.productVariantId)}
                  >
                    {t("remove")}
                  </Button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label className="text-xs">{t("qty")}</Label>
                    <Input
                      type="number"
                      min={1}
                      value={c.quantity}
                      onChange={(e) =>
                        updateCart(c.productVariantId, {
                          quantity: Math.max(1, Number(e.target.value) || 1),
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
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("listed")} {formatPKR(c.originalUnitPrice)}
                  {parseSalePrice(c.finalUnitPrice) !== null
                    ? ` · Line ${formatPKR(c.quantity * parseSalePrice(c.finalUnitPrice))}`
                    : ` · ${t("typeBargainPrice")}`}
                </p>
              </div>
            ))}
            {!cart.length ? (
              <p className="text-sm text-muted-foreground">{t("noItemsYet")}</p>
            ) : null}
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <div className="space-y-1">
              <Label>{t("discount")}</Label>
              <Input
                type="number"
                min={0}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("payment")}</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="w-full">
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
            <div className="space-y-1">
              <Label>
                {paymentMethod === "CREDIT"
                  ? t("customerRequired")
                  : t("customerOptional")}
              </Label>
              <Input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={
                  paymentMethod === "CREDIT" ? t("customerNameHint") : t("customerName")
                }
              />
            </div>
            <div className="space-y-1">
              <Label>
                {paymentMethod === "CREDIT"
                  ? t("customerPhoneRequiredLabel")
                  : t("customerPhone")}
              </Label>
              <Input
                type="tel"
                inputMode="tel"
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
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="name@email.com"
                dir="ltr"
              />
            </div>
            {paymentMethod === "CREDIT" ? (
              <>
                <p className="text-xs text-amber-600">{t("creditHint")}</p>
                <div className="space-y-1">
                  <Label>{t("paidNowOptional")}</Label>
                  <Input
                    type="number"
                    min={0}
                    value={amountPaidNow}
                    onChange={(e) => setAmountPaidNow(e.target.value)}
                    placeholder="e.g. 1000"
                  />
                </div>
              </>
            ) : null}
            <div className="flex justify-between text-sm">
              <span>{t("subtotal")}</span>
              <span>{formatPKR(subtotal)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold">
              <span>{t("total")}</span>
              <span>{formatPKR(total)}</span>
            </div>
            <Button
              className="w-full"
              disabled={saving || !cart.length || !allPricesEntered}
              onClick={completeSale}
            >
              {saving ? t("saving") : t("completeSale")}
            </Button>
          </div>
        </div>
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
