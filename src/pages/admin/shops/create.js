import { useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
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
s
function monthEnd(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth() + 1, 0);
}

export default function CreateShopPage() {
  const router = useRouter();
  const today = new Date().toISOString().slice(0, 10);
  const end = monthEnd().toISOString().slice(0, 10);
  const [form, setForm] = useState({
    shopName: "",
    ownerName: "",
    phone: "",
    marketName: "Saddar Rio Center",
    address: "",
    monthlyFee: 5000,
    accessStartDate: today,
    accessEndDate: end,
    ownerPassword: "",
    accessStatus: "BLOCKED",
  });
  const [loading, setLoading] = useState(false);

  function set(key, value) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/admin/shops", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      toast.error(data.error || "Failed");
      return;
    }
    toast.success("Shop created");
    router.push(`/admin/shops/${data.shop._id}`);
  }

  return (
    <AppShell variant="admin" title="Create Shop">
      <form
        onSubmit={onSubmit}
        className="mx-auto max-w-xl space-y-4 rounded-lg border border-border bg-card p-6"
      >
        {[
          ["shopName", "Shop name", "text"],
          ["ownerName", "Owner name", "text"],
          ["phone", "Owner phone (login)", "text"],
          ["marketName", "Market name", "text"],
          ["address", "Address", "text"],
          ["monthlyFee", "Monthly fee", "number"],
          ["ownerPassword", "Owner password", "password"],
          ["accessStartDate", "Access start", "date"],
          ["accessEndDate", "Access end", "date"],
        ].map(([key, label, type]) => (
          <div key={key} className="space-y-2">
            <Label htmlFor={key}>{label}</Label>
            <Input
              id={key}
              type={type}
              value={form[key]}
              onChange={(e) =>
                set(key, type === "number" ? Number(e.target.value) : e.target.value)
              }
              required={key !== "address"}
            />
          </div>
        ))}
        <div className="space-y-2">
          <Label>Initial access</Label>
          <Select
            value={form.accessStatus}
            onValueChange={(v) => set("accessStatus", v)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="BLOCKED">Blocked (activate after payment)</SelectItem>
              <SelectItem value="ACTIVE">Active</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" disabled={loading}>
          {loading ? "Creating..." : "Create shop + owner"}
        </Button>
      </form>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SUPER_ADMIN"] });
}
