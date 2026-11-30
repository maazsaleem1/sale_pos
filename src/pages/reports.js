import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Printer } from "lucide-react";
import { AppShell, AccessBlocked, formatPKR } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

const MONTHS = [
  { value: 1, key: "month_1" },
  { value: 2, key: "month_2" },
  { value: 3, key: "month_3" },
  { value: 4, key: "month_4" },
  { value: 5, key: "month_5" },
  { value: 6, key: "month_6" },
  { value: 7, key: "month_7" },
  { value: 8, key: "month_8" },
  { value: 9, key: "month_9" },
  { value: 10, key: "month_10" },
  { value: 11, key: "month_11" },
  { value: 12, key: "month_12" },
];

function signedPKR(n) {
  const v = Number(n) || 0;
  const abs = formatPKR(Math.abs(v));
  if (v > 0) return `+${abs}`;
  if (v < 0) return `-${abs}`;
  return abs;
}

function formatShortDate(d) {
  if (!d) return "—";
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return "—";
  return x.toLocaleDateString();
}

function MetricCard({
  index,
  title,
  value,
  hint,
  valueClass,
  onClick,
  highlight,
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-2xl border border-border bg-card p-4 text-start shadow-sm transition hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        highlight && "border-emerald-500/30 bg-emerald-500/5",
        onClick && "cursor-pointer"
      )}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-foreground">{title}</p>
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-semibold text-muted-foreground">
          {index}
        </span>
      </div>
      <p
        className={cn(
          "text-2xl font-semibold tracking-tight tabular-nums",
          valueClass
        )}
        dir="ltr"
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
          {hint}
        </p>
      ) : null}
    </button>
  );
}

export default function ReportsPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [closing, setClosing] = useState(null);
  const [loadingClosing, setLoadingClosing] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [drill, setDrill] = useState(null); // sold | paid | recovery | stock | expenses
  const [showHistory, setShowHistory] = useState(false);

  const today = now.toISOString().slice(0, 10);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1)
    .toISOString()
    .slice(0, 10);
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [summary, setSummary] = useState(null);
  const [productWise, setProductWise] = useState([]);
  const [stock, setStock] = useState([]);
  const [lowStock, setLowStock] = useState([]);

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y, y - 1, y - 2];
  }, []);

  async function loadClosing() {
    setLoadingClosing(true);
    try {
      const res = await fetch(
        `/api/reports/month-closing?year=${year}&month=${month}`
      );
      const data = await res.json();
      if (res.ok) setClosing(data);
    } finally {
      setLoadingClosing(false);
    }
  }

  async function loadHistory() {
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
    if (!shopAccessOk) return;
    loadClosing();
  }, [shopAccessOk, year, month]);

  useEffect(() => {
    if (!shopAccessOk) return;
    loadHistory();
  }, [shopAccessOk]);

  if (!shopAccessOk) return <AccessBlocked />;

  const monthLabel = t(MONTHS.find((m) => m.value === month)?.key || "month_1");
  const pnl = closing?.pnl;

  return (
    <AppShell
      title={t("reports")}
      actions={
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowHistory((v) => !v)}
          >
            {showHistory ? t("hideHistory") : t("fullHistoryDates")}
          </Button>
          <Button type="button" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" />
            {t("printReport")}
          </Button>
        </div>
      }
    >
      <div className="mb-6">
        <p className="text-sm text-muted-foreground">{t("reportsSubtitle")}</p>
      </div>

      {/* Month closing */}
      <section className="mb-8 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("cashMatchedPnl")}
            </p>
            <h2 className="text-xl font-semibold tracking-tight">
              {t("monthClosing")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t("monthClosingHint")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <Select
              value={String(month)}
              onValueChange={(v) => setMonth(Number(v))}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue>{monthLabel}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m) => (
                  <SelectItem key={m.value} value={String(m.value)}>
                    {t(m.key)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={String(year)}
              onValueChange={(v) => setYear(Number(v))}
            >
              <SelectTrigger className="w-[100px]">
                <SelectValue>{String(year)}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {loadingClosing && !closing ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {t("loading")}
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <MetricCard
                index={1}
                title={t("monthSold")}
                value={`${closing?.sold?.pcs || 0} ${t("pcs")}`}
                hint={`${t("bill")} ${formatPKR(closing?.sold?.bill)} · ${t("cost")} ${formatPKR(closing?.sold?.cost)}`}
                onClick={() => setDrill("sold")}
              />
              <MetricCard
                index={2}
                title={t("monthSalesPaid")}
                value={formatPKR(closing?.paid?.amount)}
                valueClass="text-emerald-600 dark:text-emerald-400"
                hint={`${t("due")} ${formatPKR(closing?.paid?.due)} · ${closing?.paid?.salesCount || 0} ${t("sales").toLowerCase()}`}
                onClick={() => setDrill("paid")}
              />
              <MetricCard
                index={3}
                title={t("priorRecovery")}
                value={formatPKR(closing?.recovery?.cash)}
                valueClass="text-amber-800 dark:text-amber-400"
                hint={`${t("cost")} ${formatPKR(closing?.recovery?.cost)} · ${t("soldProfit")} ${formatPKR(closing?.recovery?.profit)}`}
                onClick={() => setDrill("recovery")}
              />
              <MetricCard
                index={4}
                title={t("stockNextMonth")}
                value={`${closing?.stock?.qty || 0} ${t("pcs")}`}
                hint={`${t("value")} ${formatPKR(closing?.stock?.value)}`}
                onClick={() => setDrill("stock")}
              />
              <MetricCard
                index={5}
                title={t("expenses")}
                value={formatPKR(closing?.expenses?.total)}
                valueClass="text-rose-600 dark:text-rose-400"
                hint={`${closing?.expenses?.count || 0} ${t("entries")}`}
                onClick={() => setDrill("expenses")}
              />
              <MetricCard
                index={6}
                title={t("netProfit")}
                value={signedPKR(closing?.pnl?.netProfit)}
                valueClass={
                  (closing?.pnl?.netProfit || 0) >= 0
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-rose-600 dark:text-rose-400"
                }
                hint={t("seeDetailHint")}
                highlight
                onClick={() => setDetailOpen(true)}
              />
            </div>

            <div className="mt-4 flex flex-col gap-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("netProfitDetail")}
                </p>
                <p
                  className={cn(
                    "mt-1 text-2xl font-semibold tabular-nums",
                    (pnl?.netProfit || 0) >= 0
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  )}
                  dir="ltr"
                >
                  {signedPKR(pnl?.netProfit)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground" dir="ltr">
                  {t("trading")} {signedPKR(pnl?.tradingProfit)} ·{" "}
                  {t("recoveryProfit")} {signedPKR(pnl?.recoveryProfit)} ·{" "}
                  {t("expenses")} −{formatPKR(pnl?.expenses)}
                </p>
                {(pnl?.unpaidSoldCost || 0) > 0 ? (
                  <p className="mt-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                    {t("unpaidSoldCostNote", {
                      amount: formatPKR(pnl.unpaidSoldCost),
                    })}
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                className="bg-emerald-700 text-white hover:bg-emerald-700/90 print:hidden"
                onClick={() => setDetailOpen(true)}
              >
                {t("howCalculated")}
                <ArrowRight className="size-4" />
              </Button>
            </div>
          </>
        )}
      </section>

      <div className="mb-8 print:hidden">
        <Link
          href="/products"
          className="text-sm font-medium text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
        >
          {t("allTimeProductProfit")}
        </Link>
      </div>

      {/* Cell drill-down dialog */}
      <Dialog
        open={Boolean(drill)}
        onOpenChange={(open) => {
          if (!open) setDrill(null);
        }}
      >
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              {drill === "sold"
                ? t("monthSold")
                : drill === "paid"
                  ? t("monthSalesPaid")
                  : drill === "recovery"
                    ? t("priorRecovery")
                    : drill === "stock"
                      ? t("stockNextMonth")
                      : t("expenses")}
            </DialogTitle>
            <DialogDescription>
              {monthLabel} {year}
            </DialogDescription>
          </DialogHeader>

          {drill === "sold" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("product")}</TableHead>
                  <TableHead>{t("article")}</TableHead>
                  <TableHead>{t("qty")}</TableHead>
                  <TableHead>{t("bill")}</TableHead>
                  <TableHead>{t("cost")}</TableHead>
                  <TableHead>{t("soldProfit")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(closing?.details?.soldProducts || []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-muted-foreground"
                    >
                      {t("noSoldProducts")}
                    </TableCell>
                  </TableRow>
                ) : (
                  closing.details.soldProducts.map((r) => (
                    <TableRow key={r.productId || r.productName}>
                      <TableCell className="font-medium">
                        {r.productName}
                      </TableCell>
                      <TableCell>{r.articleNo || "—"}</TableCell>
                      <TableCell className="tabular-nums">{r.qty}</TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {formatPKR(r.bill)}
                      </TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {formatPKR(r.cost)}
                      </TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {formatPKR(r.profit)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : null}

          {drill === "paid" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("invoice")}</TableHead>
                  <TableHead>{t("saleDate")}</TableHead>
                  <TableHead>{t("customerName")}</TableHead>
                  <TableHead>{t("qty")}</TableHead>
                  <TableHead>{t("bill")}</TableHead>
                  <TableHead>{t("paidInMonth")}</TableHead>
                  <TableHead>{t("due")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(closing?.details?.sales || []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center text-muted-foreground"
                    >
                      {t("noMonthSales")}
                    </TableCell>
                  </TableRow>
                ) : (
                  closing.details.sales.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">
                        {s.invoiceNo}
                      </TableCell>
                      <TableCell>{formatShortDate(s.date)}</TableCell>
                      <TableCell>
                        {s.customerName || s.customerPhone || "—"}
                      </TableCell>
                      <TableCell className="tabular-nums">{s.qty}</TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {formatPKR(s.bill)}
                      </TableCell>
                      <TableCell
                        className="tabular-nums text-emerald-600 dark:text-emerald-400"
                        dir="ltr"
                      >
                        {formatPKR(s.paid)}
                      </TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {formatPKR(s.due)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : null}

          {drill === "recovery" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("recoveryDate")}</TableHead>
                  <TableHead>{t("oldInvoice")}</TableHead>
                  <TableHead>{t("customerName")}</TableHead>
                  <TableHead>{t("amount")}</TableHead>
                  <TableHead>{t("cost")}</TableHead>
                  <TableHead>{t("soldProfit")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(closing?.details?.recovery || []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="text-center text-muted-foreground"
                    >
                      {t("noRecoveryPayments")}
                    </TableCell>
                  </TableRow>
                ) : (
                  closing.details.recovery.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell>{formatShortDate(r.date)}</TableCell>
                      <TableCell className="font-medium">
                        {r.invoiceNo}
                        <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">
                          {formatShortDate(r.saleDate)}
                        </span>
                      </TableCell>
                      <TableCell>
                        {r.customerName || r.customerPhone || "—"}
                      </TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {formatPKR(r.amount)}
                      </TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {formatPKR(r.cost)}
                      </TableCell>
                      <TableCell
                        className="tabular-nums text-amber-700 dark:text-amber-400"
                        dir="ltr"
                      >
                        {formatPKR(r.profit)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : null}

          {drill === "stock" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("product")}</TableHead>
                  <TableHead>{t("article")}</TableHead>
                  <TableHead>{t("variants")}</TableHead>
                  <TableHead>{t("stockLeft")}</TableHead>
                  <TableHead>{t("stockCostValue")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(closing?.details?.stock || []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground"
                    >
                      {t("noStockItems")}
                    </TableCell>
                  </TableRow>
                ) : (
                  closing.details.stock.map((r) => (
                    <TableRow key={r.productId}>
                      <TableCell className="font-medium">
                        {r.productName}
                      </TableCell>
                      <TableCell>{r.articleNo || "—"}</TableCell>
                      <TableCell className="tabular-nums">
                        {r.variants}
                      </TableCell>
                      <TableCell className="tabular-nums">{r.qty}</TableCell>
                      <TableCell className="tabular-nums" dir="ltr">
                        {formatPKR(r.value)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : null}

          {drill === "expenses" ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("date")}</TableHead>
                  <TableHead>{t("category")}</TableHead>
                  <TableHead>{t("title")}</TableHead>
                  <TableHead>{t("amount")}</TableHead>
                  <TableHead>{t("note")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(closing?.details?.expenses || []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="text-center text-muted-foreground"
                    >
                      {t("noExpensesInPeriod")}
                    </TableCell>
                  </TableRow>
                ) : (
                  closing.details.expenses.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{e.day}</TableCell>
                      <TableCell>{e.category}</TableCell>
                      <TableCell className="font-medium">{e.title}</TableCell>
                      <TableCell
                        className="tabular-nums text-rose-600 dark:text-rose-400"
                        dir="ltr"
                      >
                        {formatPKR(e.amount)}
                      </TableCell>
                      <TableCell className="max-w-[160px] truncate text-muted-foreground">
                        {e.note || "—"}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Net profit detail dialog */}
      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("netProfitHowTitle")}</DialogTitle>
            <DialogDescription>
              {monthLabel} {year}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap gap-3 rounded-lg bg-emerald-500/10 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-emerald-500" />
              {t("salesFaida")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-amber-400" />
              {t("recoveryFaida")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-rose-500" />
              {t("expenses")}
            </span>
          </div>

          <p className="text-sm text-muted-foreground">{t("calcLegend")}</p>

          <div className="space-y-3">
            <div className="rounded-xl border border-border p-3">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide">
                <span className="text-emerald-600">+ {t("add")}</span>
                <span className="tabular-nums text-emerald-600" dir="ltr">
                  +{formatPKR(closing?.paid?.amount)}
                </span>
              </div>
              <p className="mt-1 font-medium">{t("cashFromCustomers")}</p>
              <p className="text-xs text-muted-foreground">
                {t("cashFromCustomersHint")}
              </p>
            </div>

            <div className="rounded-xl border border-border p-3">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide">
                <span className="text-rose-600">— {t("minus")}</span>
                <span className="tabular-nums text-rose-600" dir="ltr">
                  —{formatPKR(closing?.paid?.paidGoodsCost)}
                </span>
              </div>
              <p className="mt-1 font-medium">{t("paidGoodsCost")}</p>
              <p className="text-xs text-muted-foreground">
                {t("paidGoodsCostHint")}
              </p>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-muted/50 px-3 py-2">
              <div>
                <p className="font-medium">{t("tradingProfit")}</p>
                <p className="text-xs text-muted-foreground tabular-nums" dir="ltr">
                  {formatPKR(closing?.paid?.amount)} –{" "}
                  {formatPKR(closing?.paid?.paidGoodsCost)}
                </p>
              </div>
              <p
                className="text-base font-semibold tabular-nums text-emerald-600"
                dir="ltr"
              >
                {signedPKR(pnl?.tradingProfit)}
              </p>
            </div>

            <div className="rounded-xl border border-border p-3">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide">
                <span className="text-emerald-600">+ {t("add")}</span>
                <span className="tabular-nums text-emerald-600" dir="ltr">
                  +{formatPKR(pnl?.recoveryProfit)}
                </span>
              </div>
              <p className="mt-1 font-medium">{t("oldDueProfit")}</p>
              <p className="text-xs text-muted-foreground">
                {t("oldDueProfitHint")}
              </p>
              <div className="mt-2 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
                {t("recoveryBreakdown", {
                  cash: formatPKR(closing?.recovery?.cash),
                  cost: formatPKR(closing?.recovery?.cost),
                  profit: formatPKR(closing?.recovery?.profit),
                })}
              </div>
            </div>

            <div className="rounded-xl border border-border p-3">
              <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide">
                <span className="text-rose-600">— {t("minus")}</span>
                <span className="tabular-nums text-rose-600" dir="ltr">
                  —{formatPKR(pnl?.expenses)}
                </span>
              </div>
              <p className="mt-1 font-medium">{t("shopExpenses")}</p>
              <p className="text-xs text-muted-foreground">
                {t("shopExpensesHint")}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-foreground px-4 py-3 text-background">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs opacity-70">{t("finalNet")}</p>
                <p className="text-xs opacity-70 tabular-nums" dir="ltr">
                  {signedPKR(pnl?.tradingProfit)} +{" "}
                  {formatPKR(pnl?.recoveryProfit)} – {formatPKR(pnl?.expenses)}
                </p>
              </div>
              <p className="text-2xl font-semibold tabular-nums" dir="ltr">
                {signedPKR(pnl?.netProfit)}
              </p>
            </div>
          </div>

          {(pnl?.unpaidSoldCost || 0) > 0 ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-3 text-sm">
              <p className="font-medium text-amber-900 dark:text-amber-200">
                {t("dueGoodsTitle")}
              </p>
              <p className="mt-1 text-xs text-amber-900/80 dark:text-amber-200/80">
                {t("dueGoodsBody", {
                  amount: formatPKR(pnl.unpaidSoldCost),
                })}
              </p>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Existing date-range reports */}
      {showHistory ? (
        <div className="space-y-6 print:hidden">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label>{t("from")}</Label>
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("to")}</Label>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <Button type="button" onClick={loadHistory}>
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
                <p className="text-sm text-muted-foreground">
                  {t("variantsNeedRestock")}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card>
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

          <Card>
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
                      <TableCell className="font-medium">
                        {p.productName}
                      </TableCell>
                      <TableCell>{p.articleNo || "-"}</TableCell>
                      <TableCell>{p.variantCount}</TableCell>
                      <TableCell className="tabular-nums">
                        {p.totalStock}
                      </TableCell>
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
        </div>
      ) : null}
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
