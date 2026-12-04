import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import {
  AppShell,
  AccessBlocked,
  PageCard,
  formatPKR,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { AmountInWords } from "@/components/ui/AmountInWords";
import { Textarea } from "@/components/ui/textarea";
import { ProductImagesField } from "@/components/products/ProductImagesField";
import { WebsiteSizesField } from "@/components/products/WebsiteSizesField";
import { WebsiteColorsField } from "@/components/products/WebsiteColorsField";
import { ProductTypeField } from "@/components/products/ProductTypeField";
import { WebsiteCategoryField } from "@/components/products/WebsiteCategoryField";
import { SizeGuideField } from "@/components/products/SizeGuideField";
import { productTypeSelectValue } from "@/lib/product-types";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

function stockKey(color, size) {
  return `${color ?? "__none"}::${size ?? "__none"}`;
}

export default function CreateProductPage({ shopAccessOk }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [hasColor, setHasColor] = useState(false);
  const [hasSize, setHasSize] = useState(false);
  const [colorInput, setColorInput] = useState("");
  const [colorList, setColorList] = useState([]);
  const [sizes, setSizes] = useState(["S", "M", "L"]);
  const [stockMap, setStockMap] = useState({});
  const [form, setForm] = useState({
    productName: "",
    articleNo: "",
    brandId: "",
    categoryId: "",
    supplierId: "",
    description: "",
    defaultPurchasePrice: "",
    defaultSalePrice: "",
    simpleStock: "",
    amountPaidNow: "",
    showOnWebsite: false,
    productType: "Tshirt",
    websiteCategoryId: "",
    isNewArrival: false,
    sizeChartId: "",
    showSizeGuide: true,
    sizeChart: null,
    onlineSalePrice: "",
    websiteSizes: [],
    websiteColors: [],
  });
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!shopAccessOk) return;
    Promise.all([
      fetch("/api/brands").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/suppliers").then((r) => r.json()),
    ]).then(([b, c, s]) => {
      setBrands(b.brands || []);
      setCategories(c.categories || []);
      setSuppliers(s.suppliers || []);
    });
  }, [shopAccessOk]);

  const matrixColors = useMemo(() => {
    if (!hasColor) return [null];
    return colorList;
  }, [hasColor, colorList]);

  const matrixSizes = useMemo(() => {
    if (!hasSize) return [null];
    return sizes;
  }, [hasSize, sizes]);

  const showStockMatrix = hasColor || hasSize;

  function addColor() {
    const name = colorInput.trim();
    if (!name) return;
    if (colorList.some((c) => c.toLowerCase() === name.toLowerCase())) {
      return toast.error("Color already added");
    }
    setColorList((prev) => [...prev, name]);
    setColorInput("");
  }

  function removeColor(name) {
    setColorList((prev) => prev.filter((c) => c !== name));
    setStockMap((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((key) => {
        if (key.startsWith(`${name}::`)) delete next[key];
      });
      return next;
    });
  }

  function setCellStock(color, size, value) {
    const key = stockKey(color, size);
    setStockMap((prev) => ({ ...prev, [key]: value }));
  }

  function getCellStock(color, size) {
    return stockMap[stockKey(color, size)] ?? "";
  }

  function buildVariants() {
    const purchase = Number(form.defaultPurchasePrice || 0);
    const sale = Number(form.defaultSalePrice || 0);

    if (!hasColor && !hasSize) {
      const qty = Number(form.simpleStock || 0);
      return [
        {
          color: null,
          size: null,
          stockQuantity: qty,
          purchasePrice: purchase,
          defaultSalePrice: sale,
        },
      ];
    }

    if (hasColor && !colorList.length) return [];
    if (hasSize && !sizes.length) return [];

    const variants = [];
    for (const color of matrixColors) {
      for (const size of matrixSizes) {
        const raw = getCellStock(color, size);
        const stockQuantity = raw === "" ? 0 : Number(raw);
        variants.push({
          color,
          size,
          stockQuantity: Number.isFinite(stockQuantity) ? stockQuantity : 0,
          purchasePrice: purchase,
          defaultSalePrice: sale,
        });
      }
    }
    return variants;
  }

  async function onSubmit(e) {
    e.preventDefault();
    const purchase = Number(form.defaultPurchasePrice);
    const sale = Number(form.defaultSalePrice);
    if (
      form.defaultPurchasePrice === "" ||
      !Number.isFinite(purchase) ||
      purchase <= 0
    ) {
      return toast.error(t("purchasePriceRequired"));
    }
    if (form.defaultSalePrice === "" || !Number.isFinite(sale) || sale <= 0) {
      return toast.error(t("salePriceRequired"));
    }
    if (
      !form.productType ||
      (productTypeSelectValue(form.productType) === "Other" &&
        !String(form.productType || "").trim())
    ) {
      return toast.error(t("productTypeCustomRequired"));
    }
    if (hasColor && !colorList.length) {
      return toast.error("Add at least one color");
    }
    if (hasSize && !sizes.length) {
      return toast.error("Select at least one size");
    }

    const variants = buildVariants();
    if (!variants.length) return toast.error("Add at least one variant");

    const openingStock = variants.reduce(
      (s, v) => s + Number(v.stockQuantity || 0),
      0,
    );
    const openingCost = variants.reduce(
      (s, v) => s + Number(v.stockQuantity || 0) * Number(v.purchasePrice || 0),
      0,
    );

    let amountPaidNow = 0;
    if (form.supplierId && openingStock > 0) {
      if (
        form.amountPaidNow !== "" &&
        form.amountPaidNow != null &&
        String(form.amountPaidNow).trim() !== ""
      ) {
        amountPaidNow = Number(form.amountPaidNow);
        if (!Number.isFinite(amountPaidNow) || amountPaidNow < 0) {
          return toast.error(t("enterValidAmount"));
        }
        if (amountPaidNow > openingCost) {
          return toast.error(t("paidExceedsPurchase"));
        }
      }
    }

    setLoading(true);
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productName: form.productName,
        articleNo: form.articleNo || null,
        brandId: form.brandId || null,
        categoryId: form.categoryId || null,
        supplierId: form.supplierId || null,
        description: form.description || null,
        hasColor,
        hasSize,
        defaultPurchasePrice: purchase,
        defaultSalePrice: sale,
        showOnWebsite: !!form.showOnWebsite,
        productType: form.productType || null,
        websiteCategoryId: form.websiteCategoryId || null,
        isNewArrival: !!form.isNewArrival,
        sizeChartId: form.sizeChartId || null,
        showSizeGuide: form.showSizeGuide !== false,
        onlineSalePrice:
          form.onlineSalePrice !== "" && form.onlineSalePrice != null
            ? Number(form.onlineSalePrice)
            : null,
        images,
        websiteSizes: form.showOnWebsite ? form.websiteSizes || [] : [],
        websiteColors: form.showOnWebsite ? form.websiteColors || [] : [],
        amountPaidNow: form.supplierId && openingStock > 0 ? amountPaidNow : 0,
        variants,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return toast.error(data.error);
    if (data.supplierDue > 0) {
      toast.success(
        t("supplierCreditCreated", { due: formatPKR(data.supplierDue) }),
      );
    } else {
      toast.success(t("productCreated") || "Product created");
    }
    router.push(
      form.supplierId ? `/suppliers/${form.supplierId}` : "/products",
    );
  }

  if (!shopAccessOk) return <AccessBlocked />;

  const previewVariants = buildVariants();
  const previewCount = previewVariants.length;
  const previewStock = previewVariants.reduce(
    (sum, v) => sum + (v.stockQuantity || 0),
    0,
  );
  const previewPurchaseCost = previewVariants.reduce(
    (sum, v) =>
      sum + Number(v.stockQuantity || 0) * Number(v.purchasePrice || 0),
    0,
  );
  const paidNowNum = Number(form.amountPaidNow || 0);
  const previewSupplierDue =
    form.supplierId && previewStock > 0
      ? Math.max(
          0,
          previewPurchaseCost -
            (Number.isFinite(paidNowNum) && paidNowNum > 0 ? paidNowNum : 0),
        )
      : 0;

  return (
    <AppShell title="Create Product">
      <form onSubmit={onSubmit} className="space-y-5">
        <PageCard className="p-5 md:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label>Product name</Label>
              <Input
                required
                value={form.productName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, productName: e.target.value }))
                }
                placeholder="e.g. Button Line T-Shirt"
              />
            </div>
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label>{t("productDescription")}</Label>
              <Textarea
                rows={3}
                value={form.description}
                onChange={(e) =>
                  setForm((f) => ({ ...f, description: e.target.value }))
                }
                placeholder={t("productDescriptionHint")}
              />
            </div>
            <ProductTypeField
              required
              productType={form.productType}
              t={t}
              onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
            />
            <div className="space-y-2">
              <Label>Article no</Label>
              <Input
                value={form.articleNo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, articleNo: e.target.value }))
                }
                placeholder="e.g. 0001"
              />
            </div>
            <div className="space-y-2">
              <Label>Brand</Label>
              <Select
                value={form.brandId || "__none"}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    brandId: v === "__none" ? "" : String(v),
                  }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Optional">
                    {form.brandId
                      ? brands.find((b) => String(b._id) === form.brandId)
                          ?.name || "Selected brand"
                      : "No brand"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No brand</SelectItem>
                  {brands.map((b) => (
                    <SelectItem key={String(b._id)} value={String(b._id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Category</Label>
              <Select
                value={form.categoryId || "__none"}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    categoryId: v === "__none" ? "" : String(v),
                  }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Optional">
                    {form.categoryId
                      ? categories.find(
                          (c) => String(c._id) === form.categoryId,
                        )?.name || "Selected category"
                      : "No category"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No category</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={String(c._id)} value={String(c._id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Supplier</Label>
              <Select
                value={form.supplierId || "__none"}
                onValueChange={(v) =>
                  setForm((f) => ({
                    ...f,
                    supplierId: v === "__none" ? "" : String(v),
                  }))
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Optional">
                    {form.supplierId
                      ? suppliers.find((s) => String(s._id) === form.supplierId)
                          ?.name || "Selected supplier"
                      : "No supplier"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">No supplier</SelectItem>
                  {suppliers.map((s) => (
                    <SelectItem key={String(s._id)} value={String(s._id)}>
                      {s.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>
                {t("purchasePrice")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="number"
                min={1}
                step="1"
                required
                value={form.defaultPurchasePrice}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    defaultPurchasePrice: e.target.value,
                  }))
                }
                placeholder="e.g. 800"
              />
              <AmountInWords value={form.defaultPurchasePrice} />
            </div>
            <div className="space-y-2">
              <Label>
                {t("listedSalePrice")} <span className="text-rose-500">*</span>
              </Label>
              <Input
                type="number"
                min={1}
                step="1"
                required
                value={form.defaultSalePrice}
                onChange={(e) =>
                  setForm((f) => ({ ...f, defaultSalePrice: e.target.value }))
                }
                placeholder="e.g. 1500"
              />
              <AmountInWords value={form.defaultSalePrice} />
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-6 rounded-lg border border-border bg-muted/70 p-4">
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={hasColor}
                onCheckedChange={(checked) => setHasColor(!!checked)}
              />
              Has color
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={hasSize}
                onCheckedChange={(checked) => setHasSize(!!checked)}
              />
              Has size
            </label>
          </div>
          {hasColor && !hasSize ? (
            <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Color only mode: Blue = 10 means 10 pieces of Blue with no size.
              To split Blue into Medium / Large / XL, turn on{" "}
              <span className="font-semibold">Has size</span> below, then enter
              stock in each size column (e.g. Blue → M=5, L=5).
            </p>
          ) : null}
        </PageCard>

        <PageCard className="space-y-4 p-5 md:p-6">
          <div>
            <h2 className="text-sm font-semibold">{t("websiteListing")}</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("websiteListingHint")}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={!!form.showOnWebsite}
              onCheckedChange={(checked) =>
                setForm((f) => ({ ...f, showOnWebsite: !!checked }))
              }
            />
            {t("showOnWebsite")}
          </label>
          {form.showOnWebsite ? (
            <>
              <WebsiteCategoryField
                websiteCategoryId={form.websiteCategoryId}
                isNewArrival={form.isNewArrival}
                t={t}
                onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              />
              <SizeGuideField
                sizeChartId={form.sizeChartId}
                showSizeGuide={form.showSizeGuide}
                t={t}
                onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              />
              <WebsiteSizesField
                value={form.websiteSizes}
                onChange={(websiteSizes) =>
                  setForm((f) => ({ ...f, websiteSizes }))
                }
                productType={form.productType || "Tshirt"}
                sizeChart={form.sizeChart}
                t={t}
              />
              <WebsiteColorsField
                value={form.websiteColors}
                onChange={(websiteColors) =>
                  setForm((f) => ({ ...f, websiteColors }))
                }
                t={t}
              />
            </>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>{t("onlineSalePrice")}</Label>
              <Input
                type="number"
                min={0}
                step="1"
                value={form.onlineSalePrice}
                onChange={(e) =>
                  setForm((f) => ({ ...f, onlineSalePrice: e.target.value }))
                }
                placeholder={t("onlineSalePriceHint")}
              />
              <AmountInWords value={form.onlineSalePrice} />
            </div>
          </div>
          <ProductImagesField images={images} onChange={setImages} t={t} />
        </PageCard>

        {!showStockMatrix ? (
          <PageCard className="p-5 md:p-6">
            <Label>Opening stock</Label>
            <p className="mt-1 text-xs text-muted-foreground">
              For export/mix items with no color or size.
            </p>
            <Input
              className="mt-3 max-w-xs"
              type="number"
              min={0}
              value={form.simpleStock}
              onChange={(e) =>
                setForm((f) => ({ ...f, simpleStock: e.target.value }))
              }
              placeholder="e.g. 100"
            />
          </PageCard>
        ) : (
          <PageCard className="p-5 md:p-6">
            <h2 className="text-sm font-semibold text-foreground">
              Variant stock setup
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {hasColor && hasSize
                ? "Each cell is one variant. Example: Blue row → M=5, L=5 means 5 Medium + 5 Large Blue."
                : hasColor
                  ? "Only color is on. Turn on Has size to enter Medium / Large separately."
                  : hasSize
                    ? "Enter stock for each size."
                    : "Enter opening stock."}
            </p>

            {hasColor ? (
              <div className="mt-4 space-y-3">
                <Label>Colors</Label>
                <div className="flex flex-wrap gap-2">
                  <Input
                    className="max-w-xs"
                    value={colorInput}
                    onChange={(e) => setColorInput(e.target.value)}
                    placeholder="e.g. Blue"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addColor();
                      }
                    }}
                  />
                  <Button type="button" variant="outline" onClick={addColor}>
                    Add color
                  </Button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {colorList.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => removeColor(c)}
                      className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 dark:hover:text-red-300"
                      title="Remove color"
                    >
                      {c} ×
                    </button>
                  ))}
                  {!colorList.length ? (
                    <p className="text-xs text-muted-foreground">
                      Add colors like Blue, White, Brown
                    </p>
                  ) : null}
                </div>
              </div>
            ) : null}

            {hasSize ? (
              <div className="mt-4 space-y-2">
                <Label>Sizes</Label>
                <div className="flex flex-wrap gap-2">
                  {SIZES.map((s) => {
                    const on = sizes.includes(s);
                    return (
                      <Button
                        key={s}
                        type="button"
                        size="sm"
                        variant={on ? "default" : "outline"}
                        onClick={() =>
                          setSizes((prev) =>
                            on ? prev.filter((x) => x !== s) : [...prev, s],
                          )
                        }
                      >
                        {s}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {(!hasColor || colorList.length > 0) &&
            (!hasSize || sizes.length > 0) ? (
              <div className="mt-5 overflow-x-auto rounded-lg border border-border bg-card">
                <div
                  className="min-w-[420px]"
                  style={{
                    display: "grid",
                    gridTemplateColumns: `minmax(110px, 1.2fr) repeat(${matrixSizes.length}, minmax(72px, 1fr))`,
                  }}
                >
                  <div className="flex h-11 items-center border-b border-border bg-muted px-3 text-xs font-semibold text-foreground">
                    {hasColor ? "Color" : "Variant"}
                  </div>
                  {matrixSizes.map((size) => (
                    <div
                      key={`h-${String(size)}`}
                      className="flex h-11 items-center justify-center border-b border-l border-border bg-muted text-xs font-semibold text-foreground"
                    >
                      {size || "Stock"}
                    </div>
                  ))}

                  {matrixColors.map((color, rowIndex) => (
                    <div key={`row-${String(color)}`} className="contents">
                      <div
                        className={`flex h-12 items-center px-3 text-sm font-medium text-foreground ${
                          rowIndex < matrixColors.length - 1
                            ? "border-b border-border"
                            : ""
                        }`}
                      >
                        {color || "Default"}
                      </div>
                      {matrixSizes.map((size) => (
                        <div
                          key={stockKey(color, size)}
                          className={`flex h-12 items-center justify-center border-l border-border px-2 ${
                            rowIndex < matrixColors.length - 1
                              ? "border-b border-border"
                              : ""
                          }`}
                        >
                          <Input
                            type="number"
                            min={0}
                            className="h-8 w-16 shrink-0 text-center tabular-nums"
                            value={getCellStock(color, size)}
                            onChange={(e) =>
                              setCellStock(color, size, e.target.value)
                            }
                            placeholder="0"
                          />
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <p className="mt-3 text-xs text-muted-foreground">
              {previewCount} variant(s) · Total opening stock {previewStock}{" "}
              pcs. Empty cells save as 0 stock.
            </p>
          </PageCard>
        )}

        {form.supplierId && previewStock > 0 ? (
          <PageCard className="space-y-3 border-amber-500/30 bg-amber-500/5 p-5 md:p-6">
            <div>
              <h2 className="text-sm font-semibold">{t("supplierCredit")}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("paidToSupplierHint")}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t("paidToSupplierNow")}</Label>
                <Input
                  type="number"
                  min={0}
                  max={previewPurchaseCost || undefined}
                  value={form.amountPaidNow}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, amountPaidNow: e.target.value }))
                  }
                  placeholder="0"
                  dir="ltr"
                />
                <AmountInWords value={form.amountPaidNow} />
              </div>
              <div className="space-y-1 self-end rounded-xl bg-background/60 px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {t("purchaseTotal")}
                </p>
                <p className="font-semibold tabular-nums" dir="ltr">
                  {formatPKR(previewPurchaseCost)}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("supplierDue")}:{" "}
                  <span className="font-medium tabular-nums" dir="ltr">
                    {formatPKR(previewSupplierDue)}
                  </span>
                </p>
              </div>
            </div>
          </PageCard>
        ) : null}

        <div className="flex gap-3">
          <Button
            type="submit"
            disabled={loading}
            className="bg-emerald-600 text-white hover:bg-emerald-500"
          >
            {loading ? "Saving..." : "Save product"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push("/products")}
          >
            Cancel
          </Button>
        </div>
      </form>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
