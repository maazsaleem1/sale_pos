import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
  formatDateTime,
  formatDate,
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
import { Badge } from "@/components/ui/badge";
import { AmountInWords } from "@/components/ui/AmountInWords";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { connectDB } from "@/lib/db";
import Shop from "@/models/Shop";
import { getSaleById } from "@/services/sale.service";

const PAY_METHODS = ["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER"];

function dash() {
  return "--------------------------------";
}

export default function InvoicePage({ shopAccessOk, initial, shop }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [data, setData] = useState(initial);
  const [deleting, setDeleting] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [savingPay, setSavingPay] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("CASH");
  const [payNote, setPayNote] = useState("");

  async function reload() {
    if (!router.query.saleId) return;
    const res = await fetch(`/api/sales?id=${router.query.saleId}`);
    const json = await res.json();
    if (res.ok) setData(json);
  }

  useEffect(() => {
    if (!shopAccessOk) return;
    if (initial && router.query.saleId) return;
    reload();
  }, [router.query.saleId, shopAccessOk]);

  async function confirmDeleteSale() {
    setDeleting(true);
    const res = await fetch(`/api/sales?id=${router.query.saleId}`, {
      method: "DELETE",
    });
    const json = await res.json();
    setDeleting(false);
    if (!res.ok) {
      toast.error(json.error);
      return;
    }
    setDeleteOpen(false);
    toast.success(t("saleDeleted"));
    router.replace("/sales");
  }

  async function onAddPayment(e) {
    e.preventDefault();
    const amount = Number(payAmount);
    if (!(amount > 0)) return toast.error(t("enterPayAmount"));
    setSavingPay(true);
    const res = await fetch("/api/sales", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: router.query.saleId,
        amount,
        paymentMethod: payMethod,
        note: payNote || undefined,
      }),
    });
    const json = await res.json();
    setSavingPay(false);
    if (!res.ok) return toast.error(json.error);
    toast.success(t("paymentRecorded"));
    setPayAmount("");
    setPayNote("");
    await reload();
  }

  if (!shopAccessOk) return <AccessBlocked />;
  if (!data?.sale) {
    return (
      <AppShell title="Invoice">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </AppShell>
    );
  }

  const { sale, items, payments = [], balance: balFromApi } = data;
  const amountPaid = Number(sale.amountPaid || 0);
  const balance =
    balFromApi != null
      ? balFromApi
      : Math.max(0, Number(sale.total) - amountPaid);
  const isOpen = sale.paymentStatus !== "PAID" && balance > 0;

  function statusLabel(status) {
    if (status === "PAID") return t("paid");
    if (status === "PARTIAL") return t("partial");
    return t("unpaid");
  }

  function itemMeta(snap) {
    const parts = [snap.color, snap.size].filter(Boolean);
    return parts.length ? parts.join(" / ") : null;
  }

  return (
    <AppShell title={`Invoice ${sale.invoiceNo}`}>
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <Button onClick={() => window.print()}>{t("printReceipt")}</Button>
        <Button
          variant="destructive"
          disabled={deleting}
          onClick={() => setDeleteOpen(true)}
        >
          {t("deleteSale")}
        </Button>
      </div>

      <div className="print:hidden">
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title={t("deleteSaleTitle")}
          description={t("deleteSaleBody", { invoice: sale.invoiceNo })}
          confirmLabel={t("deleteSale")}
          loading={deleting}
          onConfirm={confirmDeleteSale}
        />
      </div>

      {isOpen ? (
        <form
          onSubmit={onAddPayment}
          className="mb-4 space-y-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 print:hidden"
        >
          <div>
            <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
              {t("remainingBalance")}:{" "}
              <span dir="ltr">{formatPKR(balance)}</span>
            </p>
            <p className="text-xs text-muted-foreground">
              {t("installmentHint")}
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>{t("receiveAmount")}</Label>
              <Input
                type="number"
                min={1}
                max={balance}
                step="1"
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder={`Max ${balance}`}
              />
              <AmountInWords value={payAmount} />
            </div>
            <div className="space-y-1">
              <Label>{t("collectVia")}</Label>
              <Select value={payMethod} onValueChange={setPayMethod}>
                <SelectTrigger className="w-full">
                  <SelectValue>{payMethod}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {PAY_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("note")}</Label>
              <Input
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
              />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={savingPay} className="w-full">
                {savingPay ? t("saving") : t("addPayment")}
              </Button>
            </div>
          </div>
        </form>
      ) : null}

      {/* Screen-only status badges */}
      <div className="mb-3 flex flex-wrap items-center gap-2 print:hidden">
        <Badge
          variant={
            sale.paymentStatus === "PAID"
              ? "secondary"
              : sale.paymentStatus === "PARTIAL"
                ? "outline"
                : "destructive"
          }
        >
          {statusLabel(sale.paymentStatus)}
        </Badge>
        <span className="text-sm text-muted-foreground">
          {sale.paymentMethod === "CREDIT"
            ? t("paymentCredit")
            : sale.paymentMethod}
        </span>
      </div>

      {/* Thermal receipt preview + print target */}
      <div className="receipt-ticket mx-auto w-[80mm] max-w-full rounded-lg border border-border bg-white p-3 font-mono text-[11px] leading-snug text-black shadow-sm dark:border-border">
        <div className="text-center">
          <p className="text-sm font-bold uppercase tracking-wide">
            {shop?.shopName}
          </p>
          {shop?.phone ? (
            <p className="mt-0.5" dir="ltr">
              {shop.phone}
            </p>
          ) : null}
          {(shop?.marketName || shop?.address) && (
            <p className="mt-0.5 text-[10px]">
              {[shop?.marketName, shop?.address].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>

        <pre className="my-1 overflow-hidden whitespace-pre text-center leading-none">
          {dash()}
        </pre>

        <div className="space-y-0.5">
          <div className="flex justify-between gap-2">
            <span>{t("invoice")}</span>
            <span className="text-end">{sale.invoiceNo}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span>{t("date")}</span>
            <span className="text-end" dir="ltr">
              {formatDateTime(sale.createdAt)}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span>{t("payment")}</span>
            <span className="text-end">
              {sale.paymentMethod === "CREDIT"
                ? t("paymentCredit")
                : sale.paymentMethod}{" "}
              · {statusLabel(sale.paymentStatus)}
            </span>
          </div>
          {sale.customerName ? (
            <div className="flex justify-between gap-2">
              <span>{t("customerName")}</span>
              <span className="text-end">{sale.customerName}</span>
            </div>
          ) : null}
          {sale.customerPhone ? (
            <div className="flex justify-between gap-2">
              <span>{t("customerPhone")}</span>
              <span className="text-end" dir="ltr">
                {sale.customerPhone}
              </span>
            </div>
          ) : null}
        </div>

        <pre className="my-1 overflow-hidden whitespace-pre text-center leading-none">
          {dash()}
        </pre>

        <div className="mb-1 flex justify-between text-[10px] font-semibold uppercase">
          <span>{t("item")}</span>
          <span>{t("amount")}</span>
        </div>

        <div className="space-y-2">
          {items.map((item) => {
            const meta = itemMeta(item.productSnapshot);
            return (
              <div key={item._id}>
                <p className="font-semibold">
                  {item.productSnapshot.productName}
                  {item.productSnapshot.articleNo
                    ? ` (${item.productSnapshot.articleNo})`
                    : ""}
                </p>
                {meta ? <p className="text-[10px] opacity-80">{meta}</p> : null}
                <div
                  className="flex justify-between gap-2 tabular-nums"
                  dir="ltr"
                >
                  <span>
                    {item.quantity} x {formatPKR(item.finalUnitPrice)}
                  </span>
                  <span>{formatPKR(item.lineTotal)}</span>
                </div>
              </div>
            );
          })}
        </div>

        <pre className="my-1 overflow-hidden whitespace-pre text-center leading-none">
          {dash()}
        </pre>

        <div className="space-y-0.5 tabular-nums">
          <div className="flex justify-between gap-2" dir="ltr">
            <span>{t("subtotal")}</span>
            <span>{formatPKR(sale.subtotal)}</span>
          </div>
          {Number(sale.discountAmount) > 0 ? (
            <div className="flex justify-between gap-2" dir="ltr">
              <span>{t("discount")}</span>
              <span>-{formatPKR(sale.discountAmount)}</span>
            </div>
          ) : null}
          <div
            className="flex justify-between gap-2 text-sm font-bold"
            dir="ltr"
          >
            <span>{t("grandTotal")}</span>
            <span>{formatPKR(sale.total)}</span>
          </div>
          <div className="flex justify-between gap-2" dir="ltr">
            <span>{t("paidAmount")}</span>
            <span>{formatPKR(amountPaid)}</span>
          </div>
          {balance > 0 ? (
            <div className="flex justify-between gap-2 font-semibold" dir="ltr">
              <span>{t("remainingBalance")}</span>
              <span>{formatPKR(balance)}</span>
            </div>
          ) : null}
        </div>

        {payments.length ? (
          <>
            <pre className="my-1 overflow-hidden whitespace-pre text-center leading-none">
              {dash()}
            </pre>
            <p className="mb-1 text-[10px] font-semibold uppercase">
              {t("paymentHistory")}
            </p>
            <div className="space-y-0.5">
              {payments.map((p) => (
                <div
                  key={p._id}
                  className="flex justify-between gap-2 text-[10px] tabular-nums"
                  dir="ltr"
                >
                  <span>
                    {formatDate(p.createdAt)} · {p.paymentMethod}
                  </span>
                  <span>{formatPKR(p.amount)}</span>
                </div>
              ))}
            </div>
          </>
        ) : null}

        <pre className="my-1 overflow-hidden whitespace-pre text-center leading-none">
          {dash()}
        </pre>
        <p className="text-center text-[10px]">{t("thankYou")}</p>
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  const auth = await requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
  if (auth.redirect) return auth;
  if (!auth.props.shopAccessOk) return auth;

  await connectDB();
  const shop = await Shop.findById(auth.props.session.user.shopId).lean();
  const data = await getSaleById(
    auth.props.session.user.shopId,
    ctx.params.saleId,
  );

  return {
    props: {
      ...auth.props,
      shop: shop
        ? {
            shopName: shop.shopName,
            phone: shop.phone,
            marketName: shop.marketName,
            address: shop.address || "",
          }
        : null,
      initial: data ? JSON.parse(JSON.stringify(data)) : null,
    },
  };
}
