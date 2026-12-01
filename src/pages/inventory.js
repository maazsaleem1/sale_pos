import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function InventoryPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [products, setProducts] = useState([]);
  const [totals, setTotals] = useState(null);

  async function load() {
    const res = await fetch("/api/inventory");
    const data = await res.json();
    setProducts(data.products || []);
    setTotals(data.totals || null);
  }

  useEffect(() => {
    if (shopAccessOk) load();
  }, [shopAccessOk]);

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("inventory")}>
      {totals ? (
        <div className="mb-4 grid gap-3 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t("stockLeft")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {totals.stockQty}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t("stockCostValue")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-semibold tabular-nums">
                {formatPKR(totals.stockCostValue)}
              </p>
              <p className="text-xs text-muted-foreground">
                {t("stockCostHint")}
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
              <p className="text-2xl font-semibold tabular-nums">
                {formatPKR(totals.stockSaleValue)}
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
              <TableHead>{t("product")}</TableHead>
              <TableHead>{t("article")}</TableHead>
              <TableHead>{t("brand")}</TableHead>
              <TableHead>{t("variants")}</TableHead>
              <TableHead>{t("stock")}</TableHead>
              <TableHead>{t("purchasePrice")}</TableHead>
              <TableHead>{t("stockCostValue")}</TableHead>
              <TableHead>{t("salePrice")}</TableHead>
              <TableHead className="text-end">{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {products.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={9}
                  className="h-24 text-center text-muted-foreground"
                >
                  {t("noProductsYet")}
                </TableCell>
              </TableRow>
            ) : null}
            {products.map((p) => (
              <TableRow key={p._id}>
                <TableCell className="font-medium">{p.productName}</TableCell>
                <TableCell className="text-muted-foreground">
                  {p.articleNo || "-"}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {p.brandId?.name || "-"}
                </TableCell>
                <TableCell>{p.variantCount}</TableCell>
                <TableCell className="tabular-nums">{p.totalStock}</TableCell>
                <TableCell className="tabular-nums">
                  {formatPKR(
                    p.avgPurchasePrice ?? p.defaultPurchasePrice
                  )}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatPKR(p.stockCostValue)}
                </TableCell>
                <TableCell className="tabular-nums">
                  {formatPKR(p.defaultSalePrice)}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Link href={`/inventory/${p._id}`}>
                      <Button size="sm" variant="outline">
                        {t("view")}
                      </Button>
                    </Link>
                    <Link href={`/products/${p._id}/edit`}>
                      <Button size="sm">{t("edit")}</Button>
                    </Link>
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
