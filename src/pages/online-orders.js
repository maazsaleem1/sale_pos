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

  async function openOrder(order) {
    const id = order._id || order.id;
    const res = await fetch(`/api/online-orders?id=${id}`);
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error || "Failed");
      setSelected(order);
      return;
    }
    setSelected({
      ...data.order,
      nextStatus: data.order.nextStatus || getNextFromSelected(data.order),
    });
  }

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
    if (data.email?.error) {
      return toast.error(data.email.error);
    }
    toast.success(
      order.confirmationEmailSent ? t("orderEmailResent") : t("orderEmailSent"),
    );
    if (data.order) {
      setSelected((prev) =>
        prev
          ? {
              ...prev,
              ...data.order,
              nextStatus:
                data.order.nextStatus || getNextFromSelected(data.order),
            }
          : prev,
      );
    }
    load();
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
        <Button
          type="button"
          variant="outline"
          onClick={load}
          disabled={loading}
        >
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
                  <div className="flex flex-col items-start gap-1">
                    <Badge variant={statusVariant(o.status)}>{o.status}</Badge>
                    {o.confirmationEmailSent ? (
                      <span className="text-[10px] font-medium text-emerald-600">
                        {t("emailSentBadge")}
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openOrder(o)}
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
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-sm text-muted-foreground"
                >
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
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-background p-5 shadow-xl">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold">
                  {selected.orderNumber}
                </h2>
                <Badge
                  className="mt-1"
                  variant={statusVariant(selected.status)}
                >
                  {selected.status}
                </Badge>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelected(null)}
              >
                {t("close")}
              </Button>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-3 text-sm">
              <p className="font-medium">{t("customerDetails")}</p>
              <div className="mt-2 space-y-1">
                <p>
                  <span className="text-muted-foreground">
                    {t("customer")}:
                  </span>{" "}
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
                <p>
                  <span className="text-muted-foreground">
                    {t("paymentMethod")}:
                  </span>{" "}
                  {selected.paymentMethod || "COD"}
                </p>
                {selected.trackingNumber ? (
                  <p>
                    <span className="text-muted-foreground">
                      {t("trackingNumber")}:
                    </span>{" "}
                    {selected.trackingNumber}
                  </p>
                ) : null}
                <p className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-muted-foreground">
                    {t("confirmationEmail")}:
                  </span>
                  {selected.confirmationEmailSent ? (
                    <>
                      <Badge variant="default">{t("emailSentBadge")}</Badge>
                      {selected.confirmationEmailSentAt ? (
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(selected.confirmationEmailSentAt)}
                          {selected.confirmationEmailCount > 1
                            ? ` · ×${selected.confirmationEmailCount}`
                            : ""}
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <Badge variant="secondary">{t("emailNotSentBadge")}</Badge>
                  )}
                </p>
              </div>
            </div>

            <div className="mt-4 border-t border-border pt-3">
              <p className="mb-2 text-sm font-medium">{t("orderItems")}</p>
              <ul className="space-y-3">
                {(selected.items || []).map((item, idx) => {
                  const lineTotal =
                    Number(item.unitPrice || 0) * Number(item.quantity || 0);
                  return (
                    <li
                      key={idx}
                      className="flex gap-3 rounded-xl border border-border p-3"
                    >
                      <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                        {item.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.imageUrl}
                            alt={item.productName || "Product"}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-muted-foreground">
                            {t("noImage")}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium leading-snug">
                          {item.productName || t("product")}
                        </p>
                        {item.productType ? (
                          <p className="text-xs text-muted-foreground">
                            {t("productType")}: {item.productType}
                          </p>
                        ) : null}
                        {item.sku ? (
                          <p className="text-xs text-muted-foreground">
                            {t("articleNo")}: {item.sku}
                          </p>
                        ) : null}
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                          {item.size ? (
                            <span className="rounded-md border border-border px-1.5 py-0.5">
                              {t("size")}: {item.size}
                            </span>
                          ) : null}
                          {item.color ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-border px-1.5 py-0.5">
                              <span
                                className="inline-block size-3 rounded-full border border-border"
                                style={{
                                  backgroundColor: item.colorHex || "#ccc",
                                }}
                              />
                              {t("color")}: {item.color}
                            </span>
                          ) : null}
                          <span className="rounded-md border border-border px-1.5 py-0.5">
                            {t("qty")}: {item.quantity}
                          </span>
                        </div>
                        {item.description ? (
                          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                            {item.description}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm">
                          <span className="text-muted-foreground">
                            {formatPKR(item.unitPrice)} × {item.quantity}
                          </span>
                          <span className="font-semibold">
                            {formatPKR(lineTotal)}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
              <div className="flex justify-between">
                <span>{t("subtotal")}</span>
                <span>{formatPKR(selected.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("shipping")}</span>
                <span>{formatPKR(selected.shipping)}</span>
              </div>
              {Number(selected.tax) > 0 ? (
                <div className="flex justify-between">
                  <span>{t("tax")}</span>
                  <span>{formatPKR(selected.tax)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-base font-semibold">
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
                {selected.confirmationEmailSent
                  ? t("resendOrderEmail")
                  : t("sendOrderEmail")}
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
