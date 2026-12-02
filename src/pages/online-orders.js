import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { PackageSearch } from "lucide-react";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
  formatDateTime,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

const STATUS_FILTERS = [
  "All",
  "Pending",
  "Accepted",
  "Shipped",
  "Delivered",
  "Cancelled",
];

function statusVariant(status) {
  if (status === "Pending") return "secondary";
  if (status === "Accepted") return "default";
  if (status === "Shipped") return "outline";
  if (status === "Delivered") return "default";
  if (status === "Cancelled") return "destructive";
  return "secondary";
}

export default function OnlineOrdersPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [orders, setOrders] = useState([]);
  const [status, setStatus] = useState("All");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (status && status !== "All") params.set("status", status);
    if (q.trim()) params.set("q", q.trim());
    const res = await fetch(`/api/online-orders?${params}`);
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return toast.error(data.error || "Failed");
    setOrders(data.orders || []);
  }

  useEffect(() => {
    if (!shopAccessOk) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const params = new URLSearchParams();
      if (status && status !== "All") params.set("status", status);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/online-orders?${params}`);
      const data = await res.json();
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) {
        toast.error(data.error || "Failed");
        return;
      }
      setOrders(data.orders || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [shopAccessOk, status]);

  const pendingCount = useMemo(
    () => orders.filter((o) => o.status === "Pending").length,
    [orders],
  );

  async function applyStatus(order, nextStatus) {
    const res = await fetch("/api/online-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: order._id || order.id, status: nextStatus }),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error || "Failed");
    toast.success(t("orderStatusUpdated", { status: nextStatus }));
    setConfirmTarget(null);
    if (selected && String(selected._id) === String(order._id)) {
      setSelected(data.order);
    }
    load();
  }

  async function resendEmail(order) {
    const res = await fetch("/api/online-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "resendEmail",
        id: order._id || order.id,
      }),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error || "Failed");
    if (data.email?.skipped) {
      return toast.message(data.email.reason || t("emailNotConfigured"));
    }
    toast.success(t("orderEmailSent"));
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("onlineOrders")}>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("onlineOrdersHint")}
        {pendingCount > 0
          ? ` · ${t("pendingOrdersCount", { count: pendingCount })}`
          : ""}
      </p>

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map((s) => (
          <Button
            key={s}
            type="button"
            size="sm"
            variant={status === s ? "default" : "outline"}
            onClick={() => setStatus(s)}
          >
            {s === "All" ? t("all") : s}
          </Button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          className="max-w-sm"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchOrders")}
        />
        <Button type="button" variant="outline" onClick={load} disabled={loading}>
          {t("search")}
        </Button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("orderNumber")}</TableHead>
              <TableHead>{t("customer")}</TableHead>
              <TableHead>{t("date")}</TableHead>
              <TableHead>{t("total")}</TableHead>
              <TableHead>{t("status")}</TableHead>
              <TableHead>{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {orders.map((o) => (
              <TableRow key={String(o._id)}>
                <TableCell className="font-medium">{o.orderNumber}</TableCell>
                <TableCell>
                  <div className="text-sm">{o.customer?.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {o.customer?.phone || o.customer?.email}
                  </div>
                </TableCell>
                <TableCell className="text-xs">
                  {formatDateTime(o.orderDate || o.createdAt)}
                </TableCell>
                <TableCell>{formatPKR(o.totalAmount)}</TableCell>
                <TableCell>
                  <Badge variant={statusVariant(o.status)}>{o.status}</Badge>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setSelected(o)}
                    >
                      {t("view")}
                    </Button>
                    {o.nextStatus ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          setConfirmTarget({
                            order: o,
                            status: o.nextStatus,
                          })
                        }
                      >
                        {o.nextStatus}
                      </Button>
                    ) : null}
                    {o.status !== "Cancelled" && o.status !== "Delivered" ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={() =>
                          setConfirmTarget({
                            order: o,
                            status: "Cancelled",
                          })
                        }
                      >
                        {t("cancel")}
                      </Button>
                    ) : null}
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!orders.length ? (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-sm text-muted-foreground">
                  <PackageSearch className="mx-auto mb-2 size-8 opacity-40" />
                  {t("noOnlineOrders")}
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>

      {selected ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-border bg-background p-5 shadow-xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">{selected.orderNumber}</h2>
                <Badge className="mt-1" variant={statusVariant(selected.status)}>
                  {selected.status}
                </Badge>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setSelected(null)}>
                {t("close")}
              </Button>
            </div>
            <div className="space-y-2 text-sm">
              <p>
                <span className="text-muted-foreground">{t("customer")}:</span>{" "}
                {selected.customer?.name}
              </p>
              <p>
                <span className="text-muted-foreground">{t("phone")}:</span>{" "}
                {selected.customer?.phone || "-"}
              </p>
              <p>
                <span className="text-muted-foreground">Email:</span>{" "}
                {selected.customer?.email || "-"}
              </p>
              <p>
                <span className="text-muted-foreground">{t("address")}:</span>{" "}
                {selected.shippingAddress}
              </p>
              {selected.trackingNumber ? (
                <p>
                  <span className="text-muted-foreground">{t("trackingNumber")}:</span>{" "}
                  {selected.trackingNumber}
                </p>
              ) : null}
            </div>
            <ul className="mt-4 space-y-2 border-t border-border pt-3">
              {(selected.items || []).map((item, idx) => (
                <li key={idx} className="flex justify-between gap-3 text-sm">
                  <span>
                    {item.productName}
                    {item.size ? ` · ${item.size}` : ""}
                    {item.color ? ` · ${item.color}` : ""} × {item.quantity}
                  </span>
                  <span>{formatPKR(item.unitPrice * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
              <div className="flex justify-between">
                <span>{t("shipping")}</span>
                <span>{formatPKR(selected.shipping)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>{t("total")}</span>
                <span>{formatPKR(selected.totalAmount)}</span>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {selected.nextStatus || getNextFromSelected(selected) ? (
                <Button
                  type="button"
                  onClick={() =>
                    setConfirmTarget({
                      order: selected,
                      status:
                        selected.nextStatus || getNextFromSelected(selected),
                    })
                  }
                >
                  {selected.nextStatus || getNextFromSelected(selected)}
                </Button>
              ) : null}
              <Button
                type="button"
                variant="outline"
                onClick={() => resendEmail(selected)}
              >
                {t("sendOrderEmail")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
        title={t("confirmOrderStatus", {
          status: confirmTarget?.status || "",
        })}
        description={
          confirmTarget?.status === "Accepted"
            ? t("confirmAcceptOrderStock")
            : undefined
        }
        confirmLabel={confirmTarget?.status || t("confirm")}
        destructive={confirmTarget?.status === "Cancelled"}
        onConfirm={() =>
          confirmTarget &&
          applyStatus(confirmTarget.order, confirmTarget.status)
        }
      />
    </AppShell>
  );
}

function getNextFromSelected(order) {
  const map = {
    Pending: "Accepted",
    Accepted: "Shipped",
    Shipped: "Delivered",
  };
  return map[order?.status] || null;
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
