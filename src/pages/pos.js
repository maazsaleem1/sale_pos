import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import {
  ChevronDown,
  Package,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from "lucide-react";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { AmountInWords } from "@/components/ui/AmountInWords";

const PAY_METHODS = [
  "CASH",
  "JAZZCASH",
  "EASYPAISA",
  "BANK_TRANSFER",
  "CREDIT",
];

function posDraftKey(shopId) {
  return `pos-draft:${shopId || "default"}`;
}

function loadPosDraft(shopId) {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(posDraftKey(shopId));
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    return data;
  } catch {
    return null;
  }
}

function savePosDraft(shopId, draft) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(posDraftKey(shopId), JSON.stringify(draft));
  } catch {
    // ignore quota / private mode
  }
}

function clearPosDraft(shopId) {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(posDraftKey(shopId));
  } catch {
    // ignore
  }
}

export default function PosPage({ shopAccessOk, session }) {
  const router = useRouter();
  const { t } = useLanguage();
  const shopId = session?.user?.shopId || "default";
  const [brands, setBrands] = useState([]);
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState("");
  const [brandId, setBrandId] = useState("");
  const [cart, setCart] = useState([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [dealTotal, setDealTotal] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [amountPaidNow, setAmountPaidNow] = useState("");
  const [saving, setSaving] = useState(false);
  const [draftReady, setDraftReady] = useState(false);

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickedProduct, setPickedProduct] = useState(null);
  const [pickColor, setPickColor] = useState("");
  const [pickSize, setPickSize] = useState("");
  const [pickQty, setPickQty] = useState("1");
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutMore, setCheckoutMore] = useState(false);
  const [scanValue, setScanValue] = useState("");
  const scanTimerRef = useRef(null);
  const scanBusyRef = useRef(false);

  const loadProducts = useCallback(async () => {
    const res = await fetch("/api/products?lite=1");
    const data = await res.json();
    setProducts(data.products || []);
  }, []);

  // Restore cart draft after navigation away
  useEffect(() => {
    if (!shopAccessOk) return;
    const draft = loadPosDraft(shopId);
    if (draft) {
      if (Array.isArray(draft.cart)) setCart(draft.cart);
      if (draft.discountAmount != null) setDiscountAmount(draft.discountAmount);
      if (draft.dealTotal != null) setDealTotal(String(draft.dealTotal));
      if (draft.paymentMethod) setPaymentMethod(draft.paymentMethod);
      if (typeof draft.customerName === "string") {
        setCustomerName(draft.customerName);
      }
      if (typeof draft.customerPhone === "string") {
        setCustomerPhone(draft.customerPhone);
      }
      if (typeof draft.customerEmail === "string") {
        setCustomerEmail(draft.customerEmail);
      }
      if (draft.amountPaidNow != null) {
        setAmountPaidNow(String(draft.amountPaidNow));
      }
    }
    setDraftReady(true);
  }, [shopAccessOk, shopId]);

  // Persist cart until user clears items or sale completes
  useEffect(() => {
    if (!shopAccessOk || !draftReady) return;
    const empty =
      !cart.length &&
      !Number(discountAmount || 0) &&
      !dealTotal &&
      paymentMethod === "CASH" &&
      !customerName &&
      !customerPhone &&
      !customerEmail &&
      !amountPaidNow;
    if (empty) {
      clearPosDraft(shopId);
      return;
    }
    savePosDraft(shopId, {
      cart,
      discountAmount,
      dealTotal,
      paymentMethod,
      customerName,
      customerPhone,
      customerEmail,
      amountPaidNow,
    });
  }, [
    shopAccessOk,
    draftReady,
    shopId,
    cart,
    discountAmount,
    dealTotal,
    paymentMethod,
    customerName,
    customerPhone,
    customerEmail,
    amountPaidNow,
  ]);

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
          0,
        );
        return { ...p, variants, totalStock };
      });
  }, [products, q, brandId]);

  const colorsForPick = useMemo(() => {
    if (!pickedProduct) return [];
    const set = new Set(
      pickedProduct.variants
        .map((v) => v.color)
        .filter((c) => c != null && String(c).trim()),
    );
    return [...set];
  }, [pickedProduct]);

  const sizesForPick = useMemo(() => {
    if (!pickedProduct) return [];
    let list = pickedProduct.variants;
    if (pickColor) {
      list = list.filter(
        (v) => String(v.color || "").toLowerCase() === pickColor.toLowerCase(),
      );
    }
    const set = new Set(
      list.map((v) => v.size).filter((s) => s != null && s !== ""),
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
          .filter((c) => c != null && String(c).trim()),
      ),
    ];
    const sizes = [
      ...new Set(
        product.variants
          .map((v) => v.size)
          .filter((s) => s != null && s !== ""),
      ),
    ];
    setPickColor(colors[0] || "");
    setPickSize(sizes[0] || "");
    setPickQty("1");
    setPickerOpen(true);
  }

  function addScannedVariant(v) {
    if (!v?._id) return;
    if (v.stockQuantity < 1) {
      toast.error(t("outOfStock"));
      return;
    }
    const id = String(v._id);
    let added = false;
    setCart((prev) => {
      const existing = prev.find((c) => c.productVariantId === id);
      if (existing) {
        if (existing.quantity + 1 > v.stockQuantity) {
          toast.error(t("notEnoughStock"));
          return prev;
        }
        added = true;
        return prev.map((c) =>
          c.productVariantId === id
            ? { ...c, quantity: c.quantity + 1, stockQuantity: v.stockQuantity }
            : c,
        );
      }
      added = true;
      return [
        ...prev,
        {
          productVariantId: id,
          productName: v.productName,
          articleNo: v.articleNo,
          color: v.color,
          size: v.size,
          stockQuantity: v.stockQuantity,
          originalUnitPrice: v.defaultSalePrice,
          finalUnitPrice: "",
          quantity: 1,
        },
      ];
    });
    if (added) {
      toast.success(
        t("scannedAdded", { name: v.productName || v.articleNo || id }),
      );
      if (typeof window !== "undefined" && window.innerWidth < 1280) {
        setCartOpen(true);
      }
    }
  }

  const resolveBarcode = useCallback(
    async (code) => {
      const trimmed = String(code || "").trim();
      if (!trimmed || scanBusyRef.current) return;
      scanBusyRef.current = true;
      try {
        for (const p of products) {
          const match = (p.variants || []).find(
            (v) => String(v.barcode || "") === trimmed,
          );
          if (match) {
            addScannedVariant({
              ...match,
              productName: p.productName,
              articleNo: p.articleNo,
            });
            return;
          }
        }
        const res = await fetch(
          `/api/products?search=1&barcode=${encodeURIComponent(trimmed)}`,
        );
        const data = await res.json();
        const one = (data.variants || [])[0];
        if (!one) {
          toast.error(t("barcodeNotFound"));
          return;
        }
        addScannedVariant(one);
      } catch {
        toast.error(t("barcodeNotFound"));
      } finally {
        scanBusyRef.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [products, t],
  );

  useEffect(() => {
    function isTypingTarget(el) {
      if (!el) return false;
      const tag = el.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT")
        return true;
      if (el.isContentEditable) return true;
      return Boolean(el.closest?.("[contenteditable=true]"));
    }

    function flushScan(force = false) {
      const code = scanBufferRef.current.trim();
      scanBufferRef.current = "";
      if (scanTimerRef.current) {
        clearTimeout(scanTimerRef.current);
        scanTimerRef.current = null;
      }
      if (code.length >= 4 || (force && code.length >= 4)) {
        resolveBarcode(code);
      }
    }

    function onKeyDown(e) {
      if (pickerOpen) return;
      if (isTypingTarget(e.target)) return;
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      if (e.key === "Enter") {
        if (scanBufferRef.current.trim().length >= 4) {
          e.preventDefault();
          flushScan(true);
        } else {
          scanBufferRef.current = "";
        }
        return;
      }

      if (e.key.length !== 1) return;
      scanBufferRef.current += e.key;
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
      // USB scanners finish in <100ms; flush if no Enter suffix
      scanTimerRef.current = setTimeout(() => flushScan(true), 120);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    };
  }, [pickerOpen, resolveBarcode]);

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
        (c) => c.productVariantId === String(matchedVariant._id),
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
            : c,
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
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      setCartOpen(true);
    }
  }

  function updateCart(id, patch) {
    setCart((prev) =>
      prev.map((c) => (c.productVariantId === id ? { ...c, ...patch } : c)),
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

  const cartPcs = useMemo(
    () => cart.reduce((s, c) => s + Number(c.quantity || 0), 0),
    [cart],
  );

  /** Split customer deal total equally per piece across cart lines */
  function applyDealTotal() {
    if (!cart.length) return toast.error(t("cartEmpty"));
    const deal = Number(dealTotal);
    if (!Number.isFinite(deal) || deal < 0) {
      return toast.error(t("enterDealTotal"));
    }
    if (cartPcs < 1) return toast.error(t("cartEmpty"));

    // Whole rupees per piece; leftover rupees go on the last line
    const base = Math.floor(deal / cartPcs);
    let leftover = deal - base * cartPcs;

    setCart((prev) => {
      let remainingLeftover = leftover;
      return prev.map((c, index) => {
        const qty = Number(c.quantity || 0);
        if (qty < 1) return c;
        const isLast = index === prev.length - 1;
        let lineExtra = 0;
        if (isLast) {
          lineExtra = remainingLeftover;
          remainingLeftover = 0;
        } else if (remainingLeftover > 0) {
          lineExtra = Math.min(remainingLeftover, qty);
          remainingLeftover -= lineExtra;
        }
        const lineTotal = base * qty + lineExtra;
        const unit = Math.round((lineTotal / qty) * 100) / 100;
        return { ...c, finalUnitPrice: String(unit) };
      });
    });
    setDiscountAmount(0);
    toast.success(
      t("dealApplied", {
        total: formatPKR(deal),
        pcs: cartPcs,
        each: formatPKR(base),
      }),
    );
  }

  const subtotal = useMemo(
    () =>
      cart.reduce((s, c) => {
        const price = parseSalePrice(c.finalUnitPrice);
        if (price === null) return s;
        return s + c.quantity * price;
      }, 0),
    [cart],
  );
  const total = Math.max(0, subtotal - Number(discountAmount || 0));
  const allPricesEntered = cart.every(
    (c) => parseSalePrice(c.finalUnitPrice) !== null,
  );

  async function completeSale() {
    if (!cart.length) return toast.error(t("cartEmpty"));
    const missing = cart.find((c) => parseSalePrice(c.finalUnitPrice) === null);
    if (missing) {
      return toast.error(t("enterSalePriceFor", { name: missing.productName }));
    }
    if (paymentMethod === "CREDIT" && !customerName.trim()) {
      return toast.error(t("customerRequiredCredit"));
    }
    if (paymentMethod === "CREDIT" && !customerPhone.trim()) {
      return toast.error(t("customerPhoneRequired"));
    }
    const paidNow = paymentMethod === "CREDIT" ? Number(amountPaidNow || 0) : 0;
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
    setDealTotal("");
    setCustomerName("");
    setCustomerPhone("");
    setCustomerEmail("");
    setAmountPaidNow("");
    setPaymentMethod("CASH");
    clearPosDraft(shopId);
    loadProducts();
    router.push(`/sales/${data.sale._id}`);
  }

  if (!shopAccessOk) return <AccessBlocked />;

  const cartItems = (
    <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-3 py-3">
      {cart.map((c) => {
        const linePrice = parseSalePrice(c.finalUnitPrice);
        const lineTotal = linePrice !== null ? c.quantity * linePrice : null;
        return (
          <div
            key={c.productVariantId}
            className="rounded-xl border border-border bg-background px-3 py-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{c.productName}</p>
                <p className="truncate text-[11px] text-muted-foreground">
                  {[c.articleNo, c.color, c.size].filter(Boolean).join(" · ") ||
                    "—"}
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
            <div className="mt-2 flex items-end gap-2">
              <div className="w-[72px] space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  {t("qty")}
                </Label>
                <Input
                  type="number"
                  min={1}
                  className="h-8"
                  value={c.quantity}
                  onChange={(e) =>
                    updateCart(c.productVariantId, {
                      quantity: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <Label className="text-[11px] text-muted-foreground">
                  {t("price")}
                </Label>
                <Input
                  type="number"
                  min={0}
                  step="1"
                  inputMode="decimal"
                  className="h-8"
                  placeholder={t("enterPrice")}
                  value={c.finalUnitPrice}
                  onChange={(e) =>
                    updateCart(c.productVariantId, {
                      finalUnitPrice: e.target.value,
                    })
                  }
                />
              </div>
              <p
                className="mb-1 w-[76px] shrink-0 text-end text-sm font-semibold tabular-nums"
                dir="ltr"
              >
                {lineTotal !== null ? formatPKR(lineTotal) : "—"}
              </p>
            </div>
            <AmountInWords value={c.finalUnitPrice} className="mt-1" />
            <p className="mt-1 text-[11px] text-muted-foreground" dir="ltr">
              {t("listed")} {formatPKR(c.originalUnitPrice)}
            </p>
          </div>
        );
      })}
      {!cart.length ? (
        <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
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
  );

  const cartCheckout = (
    <div className="shrink-0 space-y-3 border-t border-border bg-muted/20 p-3">
      {cart.length ? (
        <div className="space-y-1">
          <div className="flex gap-2">
            <Input
              type="number"
              min={0}
              className="h-9 flex-1"
              placeholder={t("dealTotal")}
              value={dealTotal}
              onChange={(e) => setDealTotal(e.target.value)}
              dir="ltr"
            />
            <Button
              type="button"
              variant="secondary"
              className="h-9 shrink-0"
              onClick={applyDealTotal}
              disabled={!dealTotal || cartPcs < 1}
            >
              {t("splitDealPrices")}
            </Button>
          </div>
          <AmountInWords value={dealTotal} />
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Input
            type="number"
            min={0}
            className="h-9"
            placeholder={t("discount")}
            value={discountAmount}
            onChange={(e) => setDiscountAmount(e.target.value)}
          />
          <AmountInWords value={discountAmount} />
        </div>
        <Select value={paymentMethod} onValueChange={setPaymentMethod}>
          <SelectTrigger className="h-9 w-full">
            <SelectValue>
              {paymentMethod === "CREDIT" ? t("paymentCredit") : paymentMethod}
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

      <button
        type="button"
        className="flex w-full items-center justify-between rounded-lg px-1 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
        onClick={() => setCheckoutMore((v) => !v)}
      >
        {t("customerOptional")}
        <ChevronDown
          className={cn("size-4 transition", checkoutMore && "rotate-180")}
        />
      </button>

      {checkoutMore || paymentMethod === "CREDIT" ? (
        <div className="space-y-2">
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
          <div className="grid grid-cols-2 gap-2">
            <Input
              type="tel"
              inputMode="tel"
              className="h-9"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="03XXXXXXXXX"
              dir="ltr"
            />
            <Input
              type="email"
              className="h-9"
              value={customerEmail}
              onChange={(e) => setCustomerEmail(e.target.value)}
              placeholder="Email"
              dir="ltr"
            />
          </div>
          {paymentMethod === "CREDIT" ? (
            <div className="space-y-1">
              <Input
                type="number"
                min={0}
                className="h-9"
                value={amountPaidNow}
                onChange={(e) => setAmountPaidNow(e.target.value)}
                placeholder={t("paidNowOptional")}
              />
              <AmountInWords value={amountPaidNow} />
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex items-center justify-between rounded-xl border border-border bg-background px-3 py-2.5">
        <span className="text-sm font-medium">{t("total")}</span>
        <span className="text-lg font-semibold tabular-nums" dir="ltr">
          {formatPKR(total)}
        </span>
      </div>
      <Button
        className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-600/90"
        disabled={saving || !cart.length || !allPricesEntered}
        onClick={completeSale}
      >
        {saving ? t("saving") : t("completeSale")}
      </Button>
    </div>
  );

  const cartHeader = (
    <div className="flex shrink-0 items-center justify-between border-b border-border bg-muted/30 px-4 py-3">
      <div className="flex items-center gap-2">
        <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
          <ShoppingCart className="size-4" />
        </div>
        <div>
          <h2 className="text-sm font-semibold">{t("cart")}</h2>
          <p className="text-xs text-muted-foreground">
            {cart.length} {t("itemsInCart")}
            {cartPcs > 0 ? ` · ${cartPcs} ${t("pcs")}` : ""}
          </p>
        </div>
      </div>
      {cart.length ? (
        <Badge variant="secondary" className="tabular-nums" dir="ltr">
          {formatPKR(total)}
        </Badge>
      ) : null}
    </div>
  );

  return (
    <AppShell title={t("pos")}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("posSubtitle")}</p>
        <Button
          type="button"
          className="xl:hidden"
          variant="secondary"
          onClick={() => setCartOpen(true)}
        >
          <ShoppingCart className="size-4" />
          {t("cart")}
          {cart.length ? (
            <Badge className="ms-1 tabular-nums">{cart.length}</Badge>
          ) : null}
        </Button>
      </div>

      <div className="flex flex-col gap-4 xl:flex-row xl:items-start">
        {/* Catalog */}
        <section className="min-w-0 flex-1 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
          <div className="border-b border-border bg-muted/30 px-4 py-3">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-foreground">
                  {t("products")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {productRows.length} {t("products").toLowerCase()}
                  {" · "}
                  {t("scanHint")}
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

          <div className="max-h-[70vh] divide-y divide-border overflow-auto xl:max-h-[calc(100dvh-11rem)]">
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
                      variant={
                        out ? "destructive" : low ? "outline" : "secondary"
                      }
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
                        "bg-emerald-600 text-white hover:bg-emerald-600/90",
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

        {/* Desktop sticky cart */}
        <aside className="hidden xl:sticky xl:top-3 xl:flex xl:h-[calc(100dvh-5.5rem)] xl:w-[400px] xl:shrink-0 xl:flex-col xl:overflow-hidden xl:rounded-2xl xl:border xl:border-border xl:bg-card xl:shadow-sm">
          {cartHeader}
          {cartItems}
          {cartCheckout}
        </aside>
      </div>

      {/* Mobile cart sheet from the right */}
      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>{t("cart")}</SheetTitle>
          </SheetHeader>
          {cartHeader}
          {cartItems}
          {cartCheckout}
        </SheetContent>
      </Sheet>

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
            <Button
              type="button"
              variant="outline"
              onClick={() => setPickerOpen(false)}
            >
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
