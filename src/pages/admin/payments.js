import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell, formatPKR } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export default function PaymentsPage() {
  const [shops, setShops] = useState([]);
  const [payments, setPayments] = useState([]);
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const [form, setForm] = useState({
    shopId: "",
    amount: 5000,
    paymentMonth: month,
    paymentMethod: "CASH",
    note: "",
    activateAccess: true,
    extendAccessDays: 30,
  });

  async function load() {
    const [s, p] = await Promise.all([
      fetch("/api/admin/shops").then((r) => r.json()),
      fetch("/api/admin/payments").then((r) => r.json()),
    ]);
    setShops(s.shops || []);
    setPayments(p.payments || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function onSubmit(e) {
    e.preventDefault();
    const res = await fetch("/api/admin/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    toast.success("Payment recorded");
    load();
  }

  return (
    <AppShell variant="admin" title="Payments">
      <form
        onSubmit={onSubmit}
        className="mb-8 grid gap-4 rounded-lg border border-border bg-card p-4 md:grid-cols-3"
      >
        <div className="space-y-2 md:col-span-1">
          <Label>Shop</Label>
          <Select
            value={form.shopId || undefined}
            onValueChange={(v) => {
              const id = String(v);
              const shop = shops.find((s) => String(s._id) === id);
              setForm((f) => ({
                ...f,
                shopId: id,
                amount: shop?.monthlyFee || 5000,
              }));
            }}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select shop">
                {form.shopId
                  ? shops.find((s) => String(s._id) === form.shopId)
                      ?.shopName || "Selected shop"
                  : "Select shop"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {shops.map((s) => (
                <SelectItem key={String(s._id)} value={String(s._id)}>
                  {s.shopName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Amount</Label>
          <Input
            type="number"
            value={form.amount}
            onChange={(e) =>
              setForm((f) => ({ ...f, amount: Number(e.target.value) }))
            }
          />
          <AmountInWords value={form.amount} />
        </div>
        <div className="space-y-2">
          <Label>Month (YYYY-MM)</Label>
          <Input
            value={form.paymentMonth}
            onChange={(e) =>
              setForm((f) => ({ ...f, paymentMonth: e.target.value }))
            }
          />
        </div>
        <div className="space-y-2">
          <Label>Method</Label>
          <Select
            value={form.paymentMethod}
            onValueChange={(v) => setForm((f) => ({ ...f, paymentMethod: v }))}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER"].map((m) => (
                <SelectItem key={m} value={m}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label>Note</Label>
          <Input
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" className="w-full">
            Record payment + activate
          </Button>
        </div>
      </form>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Shop</TableHead>
              <TableHead>Month</TableHead>
              <TableHead>Amount</TableHead>
              <TableHead>Method</TableHead>
              <TableHead>Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {payments.map((p) => (
              <TableRow key={p._id}>
                <TableCell>{p.shopName}</TableCell>
                <TableCell>{p.paymentMonth}</TableCell>
                <TableCell>{formatPKR(p.amount)}</TableCell>
                <TableCell>{p.paymentMethod}</TableCell>
                <TableCell>
                  {new Date(p.paymentDate).toLocaleDateString()}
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
  return requirePageSession(ctx, { roles: ["SUPER_ADMIN"] });
}
