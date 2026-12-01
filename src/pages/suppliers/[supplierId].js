import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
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
import { AmountInWords } from "@/components/ui/AmountInWords";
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

const PAY_METHODS = ["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER"];

function paymentWhen(value) {
  if (!value) return { day: "—", date: "—", time: "—" };
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return { day: "—", date: "—", time: "—" };
  return {
    day: d.toLocaleDateString("en-PK", { weekday: "long" }),
    date: d.toLocaleDateString("en-PK", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
    time: d.toLocaleTimeString("en-PK", {
      hour: "numeric",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }),
  };
}

export default function SupplierDetailPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const router = useRouter();
  const supplierId = router.query.supplierId;
  const [data, setData] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("CASH");
  const [payNote, setPayNote] = useState("");
  const [savingPay, setSavingPay] = useState(false);

  async function load() {
    if (!supplierId) return;
    const res = await fetch(`/api/suppliers?id=${supplierId}`);
    const json = await res.json();
    if (!res.ok) {
      toast.error(json.error || "Not found");
      return;
    }
    setData(json);
  }

  useEffect(() => {
    if (shopAccessOk && supplierId) load();
  }, [shopAccessOk, supplierId]);

  async function onAddPayment(e) {
    e.preventDefault();
    const amount = Number(payAmount);
    if (!(amount > 0)) return toast.error(t("enterValidAmount"));
    setSavingPay(true);
    const res = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "payment",
        supplierId,
        amount,
        paymentMethod: payMethod,
        note: payNote,
      }),
    });
    const json = await res.json();
    setSavingPay(false);
    if (!res.ok) return toast.error(json.error);
    toast.success(t("supplierPaymentAdded"));
    setPayAmount("");
    setPayNote("");
    load();
  }

  function statusLabel(status) {
    if (status === "PAID") return t("paid");
    if (status === "PARTIAL") return t("partial");
    return t("unpaid");
  }

  if (!shopAccessOk) return <AccessBlocked />;

  const supplier = data?.supplier;
  const due = Number(data?.due || 0);
  const totalPaid = Number(data?.totalPaid || 0);
  const payments = data?.payments || [];

  return (
    <AppShell title={supplier?.name || t("suppliers")}>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/suppliers">
          <Button variant="outline" size="sm">
            <ArrowLeft className="size-4" />
            {t("back")}
          </Button>
        </Link>
        {supplier?.phone ? (
          <p className="text-sm text-muted-foreground" dir="ltr">
            {supplier.phone}
          </p>
        ) : null}
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {t("supplierDue")}
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums" dir="ltr">
            {formatPKR(due)}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            {t("totalPaidToSupplier")}
          </p>
          <p className="mt-1 text-2xl font-semibold tabular-nums" dir="ltr">
            {formatPKR(totalPaid)}
          </p>
        </div>
      </div>

      {due > 0 ? (
        <form
          onSubmit={onAddPayment}
          className="mb-6 space-y-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4"
        >
          <p className="text-sm font-medium">{t("paySupplierHint")}</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>{t("payAmount")}</Label>
              <Input
                type="number"
                min={1}
                max={due}
                required
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder={`Max ${due}`}
                dir="ltr"
              />
              <AmountInWords value={payAmount} />
            </div>
            <div className="space-y-1">
              <Label>{t("paymentMethod")}</Label>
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

      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold">{t("paymentHistory")}</h2>
          <p className="text-xs text-muted-foreground">
            {t("supplierPaymentHistoryHint")}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          {payments.length} {t("paymentsCount")}
        </p>
      </div>
      <div className="mb-6 overflow-hidden rounded-2xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("day")}</TableHead>
              <TableHead>{t("date")}</TableHead>
              <TableHead>{t("time")}</TableHead>
              <TableHead>{t("amount")}</TableHead>
              <TableHead>{t("paymentMethod")}</TableHead>
              <TableHead>{t("invoice")}</TableHead>
              <TableHead>{t("note")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-muted-foreground"
                >
                  {t("noPaymentsYet")}
                </TableCell>
              </TableRow>
            ) : null}
            {payments.map((p) => {
              const when = paymentWhen(p.createdAt);
              return (
                <TableRow key={p._id}>
                  <TableCell className="font-medium">{when.day}</TableCell>
                  <TableCell>{when.date}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">
                    {when.time}
                  </TableCell>
                  <TableCell>
                    <p className="font-semibold tabular-nums" dir="ltr">
                      {formatPKR(p.amount)}
                    </p>
                    <AmountInWords value={p.amount} />
                  </TableCell>
                  <TableCell>{p.paymentMethod}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.invoiceNo || "—"}
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate text-muted-foreground">
                    {p.note || "—"}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      <h2 className="mb-2 text-sm font-semibold">{t("linkedProducts")}</h2>
      <div className="mb-6 overflow-hidden rounded-2xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("product")}</TableHead>
              <TableHead>{t("article")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.products || []).length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={2}
                  className="py-8 text-center text-muted-foreground"
                >
                  {t("noLinkedProducts")}
                </TableCell>
              </TableRow>
            ) : null}
            {(data?.products || []).map((p) => (
              <TableRow key={p._id}>
                <TableCell>
                  <Link
                    href={`/inventory/${p._id}`}
                    className="font-medium hover:underline"
                  >
                    {p.productName}
                  </Link>
                </TableCell>
                <TableCell>{p.articleNo || "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <h2 className="mb-2 text-sm font-semibold">{t("purchaseBills")}</h2>
      <div className="mb-6 overflow-hidden rounded-2xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("date")}</TableHead>
              <TableHead>{t("invoice")}</TableHead>
              <TableHead>{t("product")}</TableHead>
              <TableHead>{t("qty")}</TableHead>
              <TableHead>{t("total")}</TableHead>
              <TableHead>{t("balance")}</TableHead>
              <TableHead>{t("status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data?.purchases || []).length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="py-8 text-center text-muted-foreground"
                >
                  {t("noPurchasesYet")}
                </TableCell>
              </TableRow>
            ) : null}
            {(data?.purchases || []).map((p) => {
              const when = paymentWhen(p.createdAt);
              return (
                <TableRow key={p._id}>
                  <TableCell>
                    <p className="text-sm">{when.date}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {when.day} · {when.time}
                    </p>
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {p.invoiceNo}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{p.productName}</p>
                    <p className="text-xs text-muted-foreground">
                      {[p.color, p.size].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </TableCell>
                  <TableCell className="tabular-nums">{p.quantity}</TableCell>
                  <TableCell className="tabular-nums" dir="ltr">
                    {formatPKR(p.total)}
                  </TableCell>
                  <TableCell className="tabular-nums" dir="ltr">
                    {formatPKR(p.balance)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        p.paymentStatus === "PAID"
                          ? "secondary"
                          : p.paymentStatus === "PARTIAL"
                            ? "outline"
                            : "destructive"
                      }
                    >
                      {statusLabel(p.paymentStatus)}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
