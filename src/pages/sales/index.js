import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
  formatDateTime,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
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

function SalesTableShimmer() {
  return (
    <>
      {Array.from({ length: 6 }).map((_, i) => (
        <TableRow key={i}>
          <TableCell>
            <Skeleton className="h-4 w-36" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-28" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-20" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-24" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-4 w-16" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-14 rounded-full" />
          </TableCell>
          <TableCell>
            <Skeleton className="h-5 w-14 rounded-full" />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

export default function SalesPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [sales, setSales] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  async function load(filters = {}) {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("limit", "200");
      const name = filters.customerName ?? customerName;
      const phone = filters.customerPhone ?? customerPhone;
      const pay = filters.paymentFilter ?? paymentFilter;
      if (name.trim()) params.set("customerName", name.trim());
      if (phone.trim()) params.set("customerPhone", phone.trim());
      if (pay && pay !== "all") params.set("paymentFilter", pay);
      const res = await fetch(`/api/sales?${params}`);
      const data = await res.json();
      setSales(data.sales || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!shopAccessOk) return;
    load({ paymentFilter: "all" });
  }, [shopAccessOk]);

  function onFilter(e) {
    e?.preventDefault();
    load({
      customerName,
      customerPhone,
      paymentFilter,
    });
  }

  function onClear() {
    setCustomerName("");
    setCustomerPhone("");
    setPaymentFilter("all");
    load({
      customerName: "",
      customerPhone: "",
      paymentFilter: "all",
    });
  }

  function onPaymentChange(value) {
    setPaymentFilter(value);
    load({
      customerName,
      customerPhone,
      paymentFilter: value,
    });
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("sales")}>
      <form
        onSubmit={onFilter}
        className="mb-4 grid gap-3 rounded-lg border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="space-y-1">
          <Label htmlFor="filter-name">{t("customerName")}</Label>
          <Input
            id="filter-name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder={t("filterByName")}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="filter-phone">{t("customerPhone")}</Label>
          <Input
            id="filter-phone"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            placeholder={t("filterByPhone")}
            dir="ltr"
          />
        </div>
        <div className="space-y-1">
          <Label>{t("payment")}</Label>
          <Select value={paymentFilter} onValueChange={onPaymentChange}>
            <SelectTrigger className="w-full">
              <SelectValue>
                {paymentFilter === "all"
                  ? t("filterAll")
                  : paymentFilter === "credit"
                    ? t("paymentCredit")
                    : paymentFilter === "paid"
                      ? t("paid")
                      : paymentFilter === "unpaid"
                        ? t("unpaid")
                        : t("partial")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("filterAll")}</SelectItem>
              <SelectItem value="credit">{t("paymentCredit")}</SelectItem>
              <SelectItem value="paid">{t("paid")}</SelectItem>
              <SelectItem value="unpaid">{t("unpaid")}</SelectItem>
              <SelectItem value="partial">{t("partial")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end gap-2">
          <Button type="submit" disabled={loading} className="flex-1">
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                {t("loading")}
              </>
            ) : (
              t("filter")
            )}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onClear}
            disabled={loading}
          >
            {t("clear")}
          </Button>
        </div>
      </form>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("invoice")}</TableHead>
              <TableHead>{t("date")}</TableHead>
              <TableHead>{t("customerOptional")}</TableHead>
              <TableHead>{t("customerPhone")}</TableHead>
              <TableHead>{t("total")}</TableHead>
              <TableHead>{t("remainingBalance")}</TableHead>
              <TableHead>{t("payment")}</TableHead>
              <TableHead>{t("status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <SalesTableShimmer />
            ) : sales.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="h-24 text-center text-muted-foreground"
                >
                  {t("noSalesFound")}
                </TableCell>
              </TableRow>
            ) : (
              sales.map((s) => {
                const amountPaid = Number(s.amountPaid || 0);
                const balance = Math.max(0, Number(s.total) - amountPaid);
                const status =
                  s.paymentStatus ||
                  (balance <= 0
                    ? "PAID"
                    : amountPaid > 0
                      ? "PARTIAL"
                      : "UNPAID");
                return (
                  <TableRow key={s._id}>
                    <TableCell>
                      <Link className="underline" href={`/sales/${s._id}`}>
                        {s.invoiceNo}
                      </Link>
                    </TableCell>
                    <TableCell>{formatDateTime(s.createdAt)}</TableCell>
                    <TableCell>{s.customerName || "-"}</TableCell>
                    <TableCell dir="ltr">{s.customerPhone || "-"}</TableCell>
                    <TableCell>{formatPKR(s.total)}</TableCell>
                    <TableCell className="tabular-nums" dir="ltr">
                      {formatPKR(balance)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">
                        {s.paymentMethod === "CREDIT"
                          ? t("paymentCredit")
                          : s.paymentMethod}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          status === "PAID"
                            ? "secondary"
                            : status === "PARTIAL"
                              ? "outline"
                              : "destructive"
                        }
                      >
                        {status === "PAID"
                          ? t("paid")
                          : status === "PARTIAL"
                            ? t("partial")
                            : t("unpaid")}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
