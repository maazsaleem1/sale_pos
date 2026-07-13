import { useEffect, useState } from "react";
import { AppShell, AccessBlocked, formatPKR } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export default function ReportsPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .slice(0, 10);
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [summary, setSummary] = useState(null);
  const [productWise, setProductWise] = useState([]);
  const [stock, setStock] = useState([]);
  const [lowStock, setLowStock] = useState([]);

  async function load() {
    const [s, p, inv, low] = await Promise.all([
      fetch(`/api/sales?summary=1&from=${from}&to=${to}T23:59:59`).then((r) =>
        r.json()
      ),
      fetch(`/api/sales?productWise=1&from=${from}&to=${to}T23:59:59`).then(
        (r) => r.json()
      ),
      fetch("/api/inventory").then((r) => r.json()),
      fetch("/api/inventory?lowStock=1&threshold=5").then((r) => r.json()),
    ]);
    setSummary(s);
    setProductWise(p.rows || []);
    setStock(inv.products || []);
    setLowStock(low.items || []);
  }

  useEffect(() => {
    if (shopAccessOk) load();
  }, [shopAccessOk]);

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("reports")}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label>{t("from")}</Label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label>{t("to")}</Label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <Button type="button" onClick={load}>
          {t("runReport")}
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("salesSummary")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {formatPKR(summary?.totalSales)}
            </p>
            <p className="text-sm text-muted-foreground">
              {summary?.count || 0} {t("invoices")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("soldCost")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {formatPKR(summary?.soldCost)}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("soldProfit")}: {formatPKR(summary?.soldProfit)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("stockCostValue")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">
              {formatPKR(summary?.stockCostValue)}
            </p>
            <p className="text-sm text-muted-foreground">
              {summary?.stockQty || 0} {t("pcsLeft")}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("lowStock")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">{lowStock.length}</p>
            <p className="text-sm text-muted-foreground">{t("variantsNeedRestock")}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">{t("productWiseSales")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("product")}</TableHead>
                <TableHead>{t("article")}</TableHead>
                <TableHead>{t("qty")}</TableHead>
                <TableHead>{t("revenue")}</TableHead>
                <TableHead>{t("soldCost")}</TableHead>
                <TableHead>{t("soldProfit")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {productWise.map((r) => (
                <TableRow key={String(r._id)}>
                  <TableCell>{r.productName}</TableCell>
                  <TableCell>{r.articleNo || "-"}</TableCell>
                  <TableCell>{r.qty}</TableCell>
                  <TableCell>{formatPKR(r.revenue)}</TableCell>
                  <TableCell>{formatPKR(r.cost)}</TableCell>
                  <TableCell>{formatPKR(r.profit)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">{t("stockReport")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("product")}</TableHead>
                <TableHead>{t("article")}</TableHead>
                <TableHead>{t("variants")}</TableHead>
                <TableHead>{t("stockLeft")}</TableHead>
                <TableHead>{t("purchasePrice")}</TableHead>
                <TableHead>{t("stockCostValue")}</TableHead>
                <TableHead>{t("stockSaleValue")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stock.map((p) => (
                <TableRow key={p._id}>
                  <TableCell className="font-medium">{p.productName}</TableCell>
                  <TableCell>{p.articleNo || "-"}</TableCell>
                  <TableCell>{p.variantCount}</TableCell>
                  <TableCell className="tabular-nums">{p.totalStock}</TableCell>
                  <TableCell className="tabular-nums">
                    {formatPKR(p.defaultPurchasePrice)}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatPKR(p.stockCostValue)}
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {formatPKR(p.stockSaleValue)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
