import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, Truck } from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function SuppliersPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [suppliers, setSuppliers] = useState([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/suppliers");
    const data = await res.json();
    if (!res.ok) return toast.error(data.error || "Failed");
    setSuppliers(data.suppliers || []);
  }

  useEffect(() => {
    if (shopAccessOk) load();
  }, [shopAccessOk]);

  async function onAdd(e) {
    e.preventDefault();
    if (!name.trim()) return toast.error(t("nameRequired"));
    setSaving(true);
    const res = await fetch("/api/suppliers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), phone: phone.trim() }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return toast.error(data.error);
    setName("");
    setPhone("");
    toast.success(t("supplierAdded"));
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("suppliers")}>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("suppliersSubtitle")}
      </p>

      <form
        onSubmit={onAdd}
        className="mb-6 grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-[1fr_180px_auto]"
      >
        <div className="space-y-1">
          <Label>{t("supplierName")}</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("supplierNameHint")}
          />
        </div>
        <div className="space-y-1">
          <Label>{t("phone")}</Label>
          <Input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="03XXXXXXXXX"
            dir="ltr"
          />
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={saving} className="w-full sm:w-auto">
            <Plus className="size-4" />
            {saving ? t("saving") : t("addSupplier")}
          </Button>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("supplier")}</TableHead>
              <TableHead>{t("phone")}</TableHead>
              <TableHead>{t("products")}</TableHead>
              <TableHead>{t("supplierDue")}</TableHead>
              <TableHead className="text-end">{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {suppliers.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="py-12 text-center text-muted-foreground"
                >
                  <Truck className="mx-auto mb-2 size-8 opacity-40" />
                  {t("noSuppliersYet")}
                </TableCell>
              </TableRow>
            ) : null}
            {suppliers.map((s) => (
              <TableRow key={s._id}>
                <TableCell className="font-medium">{s.name}</TableCell>
                <TableCell dir="ltr">{s.phone || "—"}</TableCell>
                <TableCell className="tabular-nums">
                  {s.productCount || 0}
                </TableCell>
                <TableCell>
                  {Number(s.due) > 0 ? (
                    <Badge
                      variant="destructive"
                      className="tabular-nums"
                      dir="ltr"
                    >
                      {formatPKR(s.due)}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground" dir="ltr">
                      {formatPKR(0)}
                    </span>
                  )}
                </TableCell>
                <TableCell className="text-end">
                  <Link href={`/suppliers/${s._id}`}>
                    <Button size="sm" variant="outline">
                      {t("view")}
                    </Button>
                  </Link>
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
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
