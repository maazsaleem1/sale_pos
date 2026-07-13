import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { toast } from "sonner";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function InventoryProductPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const router = useRouter();
  const productId = router.query.productId;
  const [product, setProduct] = useState(null);
  const [variants, setVariants] = useState([]);
  const [summary, setSummary] = useState(null);
  const [qty, setQty] = useState({});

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
  }

  useEffect(() => {
    if (shopAccessOk && productId) load();
  }, [shopAccessOk, productId]);

  async function addStock(productVariantId) {
    const quantity = Number(qty[productVariantId] || 0);
    if (quantity < 1) return toast.error(t("enterQty"));
    const res = await fetch("/api/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productVariantId, quantity }),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    toast.success(t("stockAdded"));
    setQty((q) => ({ ...q, [productVariantId]: "" }));
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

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
      <div className="mb-4">
        <Link href="/inventory">
          <Button variant="outline" size="sm">
            {t("back")}
          </Button>
        </Link>
        {product ? (
          <p className="mt-3 text-sm text-muted-foreground">
            {product.articleNo || "-"}
            {product.brandId?.name ? ` · ${product.brandId.name}` : ""}
          </p>
        ) : null}
      </div>

      {summary ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t("soldQty")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold tabular-nums">
                {summary.soldQty}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("soldRevenue")}: {formatPKR(summary.soldRevenue)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t("soldCost")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold tabular-nums">
                {formatPKR(summary.soldCost)}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("soldProfit")}: {formatPKR(summary.soldProfit)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t("stockLeft")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold tabular-nums">
                {summary.remainingQty}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("stockCostValue")}: {formatPKR(summary.remainingCostValue)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t("stockSaleValue")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xl font-semibold tabular-nums">
                {formatPKR(summary.remainingSaleValue)}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("stockSaleHint")}
              </p>
            </CardContent>
          </Card>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("color")}</TableHead>
              <TableHead>{t("size")}</TableHead>
              <TableHead>{t("stock")}</TableHead>
              <TableHead>{t("purchasePrice")}</TableHead>
              <TableHead>{t("stockCostValue")}</TableHead>
              <TableHead>{t("salePrice")}</TableHead>
              <TableHead>{t("stockIn")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {variants.map((v) => (
              <TableRow key={v._id}>
                <TableCell>{v.color || "-"}</TableCell>
                <TableCell>{v.size || "-"}</TableCell>
                <TableCell className="tabular-nums">{v.stockQuantity}</TableCell>
                <TableCell className="tabular-nums">
                  {formatPKR(v.purchasePrice)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatPKR(v.stockCostValue)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatPKR(v.defaultSalePrice)}
                </TableCell>
                <TableCell>
                  <div className="flex gap-2">
                    <Input
                      className="w-20"
                      type="number"
                      min={1}
                      value={qty[v._id] || ""}
                      onChange={(e) =>
                        setQty((q) => ({ ...q, [v._id]: e.target.value }))
                      }
                    />
                    <Button size="sm" onClick={() => addStock(v._id)}>
                      {t("add")}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
