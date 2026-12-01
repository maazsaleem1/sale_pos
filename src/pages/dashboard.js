import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ShoppingCart,
  Package,
  Warehouse,
  Receipt,
  TrendingUp,
  AlertTriangle,
  Wallet,
  ArrowUpRight,
  Boxes,
} from "lucide-react";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
  formatDateTime,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function StatCard({ label, value, hint, icon: Icon, tone = "default" }) {
  const tones = {
    default: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    amber: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
    rose: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    sky: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
  };

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </p>
          <p className="truncate text-2xl font-semibold tracking-tight text-foreground">
            <span dir="ltr" className="inline-block">
              {value}
            </span>
          </p>
          {hint ? (
            <p className="text-xs text-muted-foreground">{hint}</p>
          ) : null}
        </div>
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            tones[tone] || tones.default
          )}
        >
          <Icon className="size-5" />
        </div>
      </div>
    </div>
  );
}

export default function ShopDashboard({ shopAccessOk }) {
  const { t } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!shopAccessOk) return;
    setLoading(true);
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [shopAccessOk]);

  if (!shopAccessOk) return <AccessBlocked />;

  const lowCount = data?.lowStock?.length ?? 0;
  const quickActions = [
    { href: "/pos", label: t("pos"), icon: ShoppingCart, primary: true },
    { href: "/products/create", label: t("addProduct"), icon: Package },
    { href: "/sales", label: t("sales"), icon: Receipt },
    { href: "/inventory", label: t("inventory"), icon: Warehouse },
  ];

  function statusLabel(sale) {
    const status = sale.paymentStatus;
    if (status === "PAID") return t("paid");
    if (status === "PARTIAL") return t("partial");
    if (status === "UNPAID") return t("unpaid");
    const paid = Number(sale.amountPaid || 0);
    const bal = Math.max(0, Number(sale.total) - paid);
    if (bal <= 0) return t("paid");
    if (paid > 0) return t("partial");
    return t("unpaid");
  }

  function statusVariant(sale) {
    const label = statusLabel(sale);
    if (label === t("paid")) return "secondary";
    if (label === t("partial")) return "outline";
    return "destructive";
  }

  return (
    <AppShell title={t("dashboard")}>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{t("dashboardWelcome")}</p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
            {t("dashboardOverview")}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2">
          {quickActions.map((a) => {
            const Icon = a.icon;
            return (
              <Link key={a.href} href={a.href}>
                <Button
                  size="sm"
                  variant={a.primary ? "default" : "outline"}
                  className={cn(
                    a.primary &&
                      "bg-emerald-600 text-white hover:bg-emerald-600/90"
                  )}
                >
                  <Icon className="size-4" />
                  {a.label}
                </Button>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label={t("todaySales")}
          value={loading ? "—" : formatPKR(data?.todaySales)}
          hint={
            loading
              ? ""
              : t("invoicesCount", { count: data?.todayCount || 0 })
          }
          icon={TrendingUp}
          tone="default"
        />
        <StatCard
          label={t("thisMonth")}
          value={loading ? "—" : formatPKR(data?.monthSales)}
          hint={
            loading
              ? ""
              : t("invoicesCount", { count: data?.monthCount || 0 })
          }
          icon={Receipt}
          tone="sky"
        />
        <StatCard
          label={t("creditOutstanding")}
          value={loading ? "—" : formatPKR(data?.creditOutstanding)}
          hint={
            loading
              ? ""
              : t("openInvoicesCount", { count: data?.creditCount || 0 })
          }
          icon={Wallet}
          tone="amber"
        />
        <StatCard
          label={t("stockCostValue")}
          value={loading ? "—" : formatPKR(data?.stockCostValue)}
          hint={
            loading
              ? ""
              : `${data?.stockQty ?? 0} ${t("pcsLeft")} · ${data?.totalProducts ?? 0} ${t("products").toLowerCase()}`
          }
          icon={Boxes}
          tone={lowCount > 0 ? "rose" : "default"}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-5">
        <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm xl:col-span-3">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("recentInvoices")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("recentInvoicesHint")}
              </p>
            </div>
            <Link
              href="/sales"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              {t("viewAll")}
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("invoice")}</TableHead>
                  <TableHead>{t("date")}</TableHead>
                  <TableHead>{t("total")}</TableHead>
                  <TableHead>{t("payment")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!loading && (data?.recentInvoices || []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-28 text-center text-muted-foreground"
                    >
                      {t("noSalesFound")}
                    </TableCell>
                  </TableRow>
                ) : null}
                {(data?.recentInvoices || []).map((s) => (
                  <TableRow key={s._id}>
                    <TableCell className="font-medium">
                      <Link
                        className="text-foreground underline-offset-2 hover:underline"
                        href={`/sales/${s._id}`}
                      >
                        {s.invoiceNo}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDateTime(s.createdAt)}
                    </TableCell>
                    <TableCell className="tabular-nums" dir="ltr">
                      {formatPKR(s.total)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {s.paymentMethod === "CREDIT"
                          ? t("paymentCredit")
                          : s.paymentMethod}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(s)}>
                        {statusLabel(s)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-border bg-card shadow-sm xl:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("topSelling")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("topSellingHint")}
              </p>
            </div>
            <Link
              href="/reports"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
            >
              {t("reports")}
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>{t("product")}</TableHead>
                  <TableHead>{t("qty")}</TableHead>
                  <TableHead className="text-end">{t("revenue")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!loading && (data?.topProducts || []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-28 text-center text-muted-foreground"
                    >
                      {t("noSalesFound")}
                    </TableCell>
                  </TableRow>
                ) : null}
                {(data?.topProducts || []).map((p, i) => (
                  <TableRow key={String(p._id)}>
                    <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="font-medium">{p.name}</TableCell>
                    <TableCell className="tabular-nums">{p.qty}</TableCell>
                    <TableCell className="text-end tabular-nums" dir="ltr">
                      {formatPKR(p.revenue)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      </div>

      <section className="mt-6 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <div
              className={cn(
                "flex size-8 items-center justify-center rounded-lg",
                lowCount > 0
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
              )}
            >
              <AlertTriangle className="size-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                {t("lowStock")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("lowStockHint")}
              </p>
            </div>
          </div>
          <Link
            href="/inventory"
            className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:underline dark:text-emerald-400"
          >
            {t("inventory")}
            <ArrowUpRight className="size-3.5" />
          </Link>
        </div>
        {lowCount === 0 && !loading ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            {t("lowStockEmpty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("product")}</TableHead>
                  <TableHead>{t("color")}</TableHead>
                  <TableHead>{t("size")}</TableHead>
                  <TableHead>{t("stock")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.lowStock || []).map((v) => (
                  <TableRow key={v._id}>
                    <TableCell className="font-medium">
                      {v.productId?.productName || "-"}
                      {v.productId?.articleNo ? (
                        <span className="ms-1 text-xs text-muted-foreground">
                          ({v.productId.articleNo})
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>{v.color || "-"}</TableCell>
                    <TableCell>{v.size || "-"}</TableCell>
                    <TableCell>
                      <Badge variant="destructive">{v.stockQuantity}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </section>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
