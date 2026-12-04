import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { toast } from "sonner";
import {
  AppShell,
  AccessBlocked,
  PageCard,
} from "@/components/layout/AppShell";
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
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AmountInWords } from "@/components/ui/AmountInWords";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ProductImagesField } from "@/components/products/ProductImagesField";
import { WebsiteSizesField } from "@/components/products/WebsiteSizesField";
import { WebsiteColorsField } from "@/components/products/WebsiteColorsField";
import { ProductTypeField } from "@/components/products/ProductTypeField";
import { WebsiteCategoryField } from "@/components/products/WebsiteCategoryField";
import { SizeGuideField } from "@/components/products/SizeGuideField";
import { productTypeSelectValue } from "@/lib/product-types";
import { VariantQr } from "@/components/products/VariantQr";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

function variantKey(color, size) {
  return `${(color || "").toLowerCase()}::${size || ""}`;
}

export default function EditProductPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const router = useRouter();
  const productId = router.query.productId;
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasColor, setHasColor] = useState(false);
  const [hasSize, setHasSize] = useState(false);
  const [removeVariantTarget, setRemoveVariantTarget] = useState(null);
  const [form, setForm] = useState({
    productName: "",
    articleNo: "",
    brandId: "",
    categoryId: "",
    supplierId: "",
    description: "",
    defaultPurchasePrice: "",
    defaultSalePrice: "",
    isActive: true,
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
  const [variants, setVariants] = useState([]);
  const [removedIds, setRemovedIds] = useState([]);
  const [newColor, setNewColor] = useState("");
  const [newSize, setNewSize] = useState("");
  const [addStock, setAddStock] = useState("0");

  useEffect(() => {
    if (!shopAccessOk || !productId) return;
    Promise.all([
      fetch(`/api/products?id=${productId}`).then((r) => r.json()),
      fetch("/api/brands").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
      fetch("/api/suppliers").then((r) => r.json()),
    ]).then(([p, b, c, s]) => {
      if (!p.product) {
        toast.error(p.error || "Not found");
        return;
      }
      setBrands(b.brands || []);
      setCategories(c.categories || []);
      setSuppliers(s.suppliers || []);
      setHasColor(!!p.product.hasColor);
      setHasSize(!!p.product.hasSize);
      setForm({
        productName: p.product.productName || "",
        articleNo: p.product.articleNo || "",
        brandId: p.product.brandId?._id
          ? String(p.product.brandId._id)
          : p.product.brandId
            ? String(p.product.brandId)
            : "",
        categoryId: p.product.categoryId?._id
          ? String(p.product.categoryId._id)
          : p.product.categoryId
            ? String(p.product.categoryId)
            : "",
        supplierId: p.product.supplierId?._id
          ? String(p.product.supplierId._id)
          : p.product.supplierId
            ? String(p.product.supplierId)
            : "",
        description: p.product.description || "",
        defaultPurchasePrice: String(p.product.defaultPurchasePrice ?? ""),
        defaultSalePrice: String(p.product.defaultSalePrice ?? ""),
        isActive: p.product.isActive !== false,
        showOnWebsite: !!p.product.showOnWebsite,
        productType: p.product.productType || "Tshirt",
        websiteCategoryId: p.product.websiteCategoryId
          ? String(p.product.websiteCategoryId)
          : "",
        isNewArrival: !!p.product.isNewArrival,
        sizeChartId: p.product.sizeChartId ? String(p.product.sizeChartId) : "",
        showSizeGuide: p.product.showSizeGuide !== false,
        sizeChart: null,
        onlineSalePrice:
          p.product.onlineSalePrice != null
            ? String(p.product.onlineSalePrice)
            : "",
        websiteSizes: Array.isArray(p.product.websiteSizes)
          ? p.product.websiteSizes.map(String)
          : [],
        websiteColors: Array.isArray(p.product.websiteColors)
          ? p.product.websiteColors.map((c) => ({
              name: c.name,
              hex: c.hex || "#cccccc",
              imageUrl: c.imageUrl,
            }))
          : [],
      });
      setImages(
        Array.isArray(p.product.images) ? p.product.images.filter(Boolean) : [],
      );
      setVariants(
        (p.variants || []).map((v) => ({
          id: String(v._id),
          color: v.color,
          size: v.size,
          barcode: v.barcode || "",
          stockQuantity: String(v.stockQuantity ?? 0),
          purchasePrice: String(v.purchasePrice ?? 0),
          defaultSalePrice: String(v.defaultSalePrice ?? 0),
        })),
      );
      setRemovedIds([]);
    });
  }, [shopAccessOk, productId]);

  const existingKeys = useMemo(
    () => new Set(variants.map((v) => variantKey(v.color, v.size))),
    [variants],
  );

  const usedSizes = useMemo(() => {
    const set = new Set(
      variants.map((v) => v.size).filter((s) => s != null && s !== ""),
    );
    return set.size ? [...set] : ["S", "M", "L"];
  }, [variants]);

  const usedColors = useMemo(() => {
    const set = new Set(
      variants.map((v) => v.color).filter((c) => c != null && String(c).trim()),
    );
    return [...set];
  }, [variants]);

  function updateVariant(id, key, value) {
    setVariants((list) =>
      list.map((v) => (v.id === id ? { ...v, [key]: value } : v)),
    );
  }

  function pushVariant(color, size, stock = "0") {
    const key = variantKey(color, size);
    if (existingKeys.has(key)) return false;
    const purchase = form.defaultPurchasePrice || "0";
    const sale = form.defaultSalePrice || "0";
    setVariants((list) => [
      ...list,
      {
        id: `new-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        color: color || null,
        size: size || null,
        stockQuantity: String(stock || "0"),
        purchasePrice: purchase,
        defaultSalePrice: sale,
        isNew: true,
      },
    ]);
    return true;
  }

  function addColorAcrossSizes() {
    const color = newColor.trim();
    if (!color) return toast.error(t("addAtLeastOneColor"));
    const sizes = hasSize || usedSizes.length ? usedSizes : [null];
    let added = 0;
    for (const size of sizes) {
      if (pushVariant(color, size, addStock)) added += 1;
    }
    if (!added) return toast.error(t("variantAlreadyExists"));
    setHasColor(true);
    if (sizes.some(Boolean)) setHasSize(true);
    setNewColor("");
    toast.success(t("variantsAdded", { count: added }));
  }

  function addSizeAcrossColors() {
    if (!newSize) return toast.error(t("selectAtLeastOneSize"));
    const colors = usedColors.length ? usedColors : [null];
    let added = 0;
    for (const color of colors) {
      if (pushVariant(color, newSize, addStock)) added += 1;
    }
    if (!added) return toast.error(t("variantAlreadyExists"));
    setHasSize(true);
    if (colors.some(Boolean)) setHasColor(true);
    setNewSize("");
    toast.success(t("variantsAdded", { count: added }));
  }

  function addSingleVariant() {
    const color = newColor.trim() || null;
    const size = newSize || null;
    if (!color && !size) {
      return toast.error(t("enterColorOrSize"));
    }
    if (!pushVariant(color, size, addStock)) {
      return toast.error(t("variantAlreadyExists"));
    }
    if (color) setHasColor(true);
    if (size) setHasSize(true);
    setNewColor("");
    setNewSize("");
    toast.success(t("variantsAdded", { count: 1 }));
  }

  function removeVariant(v) {
    if (variants.length <= 1) {
      return toast.error(t("keepOneVariant"));
    }
    setRemoveVariantTarget(v);
  }

  function confirmRemoveVariant() {
    const v = removeVariantTarget;
    if (!v) return;
    if (!v.isNew) {
      setRemovedIds((ids) => [...ids, v.id]);
    }
    setVariants((list) => list.filter((row) => row.id !== v.id));
    setRemoveVariantTarget(null);
  }

  async function onSave(e) {
    e.preventDefault();
    if (variants.length < 1) {
      return toast.error(t("keepOneVariant"));
    }
    if (
      !form.productType ||
      (productTypeSelectValue(form.productType) === "Other" &&
        !String(form.productType || "").trim())
    ) {
      return toast.error(t("productTypeCustomRequired"));
    }
    setLoading(true);
    const res = await fetch("/api/products", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: productId,
        productName: form.productName,
        articleNo: form.articleNo || null,
        brandId: form.brandId || null,
        categoryId: form.categoryId || null,
        supplierId: form.supplierId || null,
        description: form.description || null,
        defaultPurchasePrice: Number(form.defaultPurchasePrice),
        defaultSalePrice: Number(form.defaultSalePrice),
        isActive: form.isActive,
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
        hasColor,
        hasSize,
        removeVariantIds: removedIds,
        variants: variants.map((v) => ({
          id: v.isNew ? undefined : v.id,
          color: v.color || null,
          size: v.size || null,
          stockQuantity: Number(v.stockQuantity),
          purchasePrice: Number(v.purchasePrice),
          defaultSalePrice: Number(v.defaultSalePrice),
        })),
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return toast.error(data.error || "Failed");
    toast.success(t("productUpdated"));
    router.push("/inventory");
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("editProduct")}>
      <div className="mb-4">
        <Link href="/inventory">
          <Button variant="outline" size="sm">
            {t("back")}
          </Button>
        </Link>
      </div>
      <form onSubmit={onSave} className="space-y-4">
        <PageCard className="space-y-4 p-4 md:p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>{t("productName")}</Label>
              <Input
                required
                value={form.productName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, productName: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>{t("articleNo")}</Label>
              <Input
                value={form.articleNo}
                onChange={(e) =>
                  setForm((f) => ({ ...f, articleNo: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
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
              productType={form.productType}
              t={t}
              onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
            />
            <div className="space-y-1">
              <Label>{t("brand")}</Label>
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
                  <SelectValue>
                    {form.brandId
                      ? brands.find((b) => String(b._id) === form.brandId)
                          ?.name || t("brand")
                      : t("noBrand")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">{t("noBrand")}</SelectItem>
                  {brands.map((b) => (
                    <SelectItem key={String(b._id)} value={String(b._id)}>
                      {b.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("category")}</Label>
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
                  <SelectValue>
                    {form.categoryId
                      ? categories.find(
                          (c) => String(c._id) === form.categoryId,
                        )?.name || t("category")
                      : t("noCategory")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">{t("noCategory")}</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={String(c._id)} value={String(c._id)}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("supplier")}</Label>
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
                  <SelectValue>
                    {form.supplierId
                      ? suppliers.find((s) => String(s._id) === form.supplierId)
                          ?.name || t("supplier")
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
            <div className="space-y-1">
              <Label>{t("purchasePrice")}</Label>
              <Input
                type="number"
                min={0}
                required
                value={form.defaultPurchasePrice}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    defaultPurchasePrice: e.target.value,
                  }))
                }
              />
              <AmountInWords value={form.defaultPurchasePrice} />
            </div>
            <div className="space-y-1">
              <Label>{t("listedSalePrice")}</Label>
              <Input
                type="number"
                min={0}
                required
                value={form.defaultSalePrice}
                onChange={(e) =>
                  setForm((f) => ({ ...f, defaultSalePrice: e.target.value }))
                }
              />
              <AmountInWords value={form.defaultSalePrice} />
            </div>
          </div>
        </PageCard>

        <PageCard className="space-y-4 p-4 md:p-6">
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
            <div className="space-y-1">
              <Label>{t("onlineSalePrice")}</Label>
              <Input
                type="number"
                min={0}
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

        <PageCard className="p-4 md:p-6">
          <h2 className="text-sm font-semibold">{t("addColorOrSize")}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("addColorOrSizeHint")}
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>{t("color")}</Label>
              <Input
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                placeholder="White"
              />
            </div>
            <div className="space-y-1">
              <Label>{t("size")}</Label>
              <Select
                value={newSize || "__none"}
                onValueChange={(v) => setNewSize(v === "__none" ? "" : v)}
              >
                <SelectTrigger className="w-full">
                  <SelectValue>{newSize || t("selectSize")}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">{t("selectSize")}</SelectItem>
                  {SIZES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("openingStock")}</Label>
              <Input
                type="number"
                min={0}
                value={addStock}
                onChange={(e) => setAddStock(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={addColorAcrossSizes}
              >
                {t("addColorAllSizes")}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={addSizeAcrossColors}
              >
                {t("addSizeAllColors")}
              </Button>
              <Button type="button" onClick={addSingleVariant}>
                {t("addOneVariant")}
              </Button>
            </div>
          </div>
        </PageCard>

        <PageCard>
          <div className="border-b border-border px-4 py-3 text-sm font-semibold">
            {t("variants")}
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("color")}</TableHead>
                <TableHead>{t("size")}</TableHead>
                <TableHead>{t("stock")}</TableHead>
                <TableHead>{t("purchasePrice")}</TableHead>
                <TableHead>{t("salePrice")}</TableHead>
                <TableHead>{t("qrCode")}</TableHead>
                <TableHead className="text-end">{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {variants.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>
                    {v.color || "-"}
                    {v.isNew ? (
                      <span className="ms-2 text-xs text-emerald-600">
                        {t("new")}
                      </span>
                    ) : null}
                  </TableCell>
                  <TableCell>{v.size || "-"}</TableCell>
                  <TableCell>
                    <Input
                      className="w-24"
                      type="number"
                      min={0}
                      value={v.stockQuantity}
                      onChange={(e) =>
                        updateVariant(v.id, "stockQuantity", e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="w-28"
                      type="number"
                      min={0}
                      value={v.purchasePrice}
                      onChange={(e) =>
                        updateVariant(v.id, "purchasePrice", e.target.value)
                      }
                    />
                    <AmountInWords
                      value={v.purchasePrice}
                      className="mt-1 max-w-[9rem]"
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      className="w-28"
                      type="number"
                      min={0}
                      value={v.defaultSalePrice}
                      onChange={(e) =>
                        updateVariant(v.id, "defaultSalePrice", e.target.value)
                      }
                    />
                    <AmountInWords
                      value={v.defaultSalePrice}
                      className="mt-1 max-w-[9rem]"
                    />
                  </TableCell>
                  <TableCell>
                    {v.isNew || !v.barcode ? (
                      <span className="text-xs text-muted-foreground">
                        {t("qrAfterSave")}
                      </span>
                    ) : (
                      <VariantQr
                        barcode={v.barcode}
                        label={[form.productName, v.color, v.size]
                          .filter(Boolean)
                          .join(" · ")}
                        size={96}
                      />
                    )}
                  </TableCell>
                  <TableCell className="text-end">
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => removeVariant(v)}
                    >
                      {t("remove")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </PageCard>

        <div className="flex gap-2">
          <Button type="submit" disabled={loading}>
            {loading ? t("saving") : t("saveProduct")}
          </Button>
          <Link href="/inventory">
            <Button type="button" variant="outline">
              {t("cancel")}
            </Button>
          </Link>
        </div>
      </form>

      <ConfirmDialog
        open={!!removeVariantTarget}
        onOpenChange={(open) => {
          if (!open) setRemoveVariantTarget(null);
        }}
        title={t("removeVariantTitle")}
        description={t("confirmRemoveVariant", {
          color: removeVariantTarget?.color || "-",
          size: removeVariantTarget?.size || "-",
        })}
        confirmLabel={t("remove")}
        onConfirm={confirmRemoveVariant}
      />
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
