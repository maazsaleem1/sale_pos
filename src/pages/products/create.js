import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import { AppShell, AccessBlocked, PageCard } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
  const [brands, setBrands] = useState([]);
  const [categories, setCategories] = useState([]);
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
    description: "",
    defaultPurchasePrice: "",
    defaultSalePrice: "",
    simpleStock: "",
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!shopAccessOk) return;
    Promise.all([
      fetch("/api/brands").then((r) => r.json()),
      fetch("/api/categories").then((r) => r.json()),
    ]).then(([b, c]) => {
      setBrands(b.brands || []);
      setCategories(c.categories || []);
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
    if (hasColor && !colorList.length) {
      return toast.error("Add at least one color");
    }
    if (hasSize && !sizes.length) {
      return toast.error("Select at least one size");
    }

    const variants = buildVariants();
    if (!variants.length) return toast.error("Add at least one variant");

    setLoading(true);
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productName: form.productName,
        articleNo: form.articleNo || null,
        brandId: form.brandId || null,
        categoryId: form.categoryId || null,
        description: form.description || null,
        hasColor,
        hasSize,
        defaultPurchasePrice: Number(form.defaultPurchasePrice || 0),
        defaultSalePrice: Number(form.defaultSalePrice || 0),
        variants,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return toast.error(data.error);
    toast.success("Product created");
    router.push("/products");
  }

  if (!shopAccessOk) return <AccessBlocked />;

  const previewCount = buildVariants().length;
  const previewStock = buildVariants().reduce(
    (sum, v) => sum + (v.stockQuantity || 0),
    0
  );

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
                      ? categories.find((c) => String(c._id) === form.categoryId)
                          ?.name || "Selected category"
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
              <Label>Purchase price</Label>
              <Input
                type="number"
                min={0}
                value={form.defaultPurchasePrice}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    defaultPurchasePrice: e.target.value,
                  }))
                }
                placeholder="0"
              />
            </div>
            <div className="space-y-2">
              <Label>Listed sale price</Label>
              <Input
                type="number"
                min={0}
                value={form.defaultSalePrice}
                onChange={(e) =>
                  setForm((f) => ({ ...f, defaultSalePrice: e.target.value }))
                }
                placeholder="0"
              />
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
                            on ? prev.filter((x) => x !== s) : [...prev, s]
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
