import { useEffect, useState } from "react";
import Link from "next/link";
import { PackagePlus } from "lucide-react";
import { toast } from "sonner";
import {
  AppShell,
  AccessBlocked,
  PageCard,
  formatPKR,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function ProductsPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const res = await fetch("/api/products");
    const d = await res.json();
    setProducts(d.products || []);
    setLoading(false);
  }

  useEffect(() => {
    if (!shopAccessOk) return;
    load();
  }, [shopAccessOk]);

  async function onDelete(id) {
    if (!confirm(t("confirmDeleteProduct"))) return;
    const res = await fetch(`/api/products?id=${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    toast.success(t("productDeleted"));
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell
      title={t("products")}
      actions={
        <Link href="/products/create">
          <Button
            type="button"
            className="bg-emerald-600 text-white hover:bg-emerald-500"
          >
            <PackagePlus className="size-4" />
            {t("addProduct")}
          </Button>
        </Link>
      }
    >
      <PageCard>
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/80 hover:bg-muted/80">
              <TableHead className="font-semibold text-foreground">
                {t("name")}
              </TableHead>
              <TableHead className="font-semibold text-foreground">
                {t("article")}
              </TableHead>
              <TableHead className="font-semibold text-foreground">
                {t("brand")}
              </TableHead>
              <TableHead className="font-semibold text-foreground">
                {t("variants")}
              </TableHead>
              <TableHead className="font-semibold text-foreground">
                {t("stock")}
              </TableHead>
              <TableHead className="font-semibold text-foreground">
                {t("salePrice")}
              </TableHead>
              <TableHead className="font-semibold text-foreground">
                {t("status")}
              </TableHead>
              <TableHead className="text-end font-semibold text-foreground">
                {t("actions")}
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!loading && products.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="h-40 text-center">
                  <p className="text-sm font-medium text-foreground">
                    {t("noProductsYet")}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("noProductsHint")}
                  </p>
                  <Link href="/products/create" className="mt-4 inline-block">
                    <Button type="button" variant="outline">
                      {t("createProduct")}
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ) : null}
            {products.map((p) => {
              const stock = (p.variants || []).reduce(
                (s, v) => s + (v.stockQuantity || 0),
                0
              );
              return (
                <TableRow key={p._id} className="hover:bg-muted/70">
                  <TableCell className="font-medium text-foreground">
                    {p.productName}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.articleNo || "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.brandId?.name || "-"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {p.variants?.length || 0}
                  </TableCell>
                  <TableCell className="tabular-nums text-foreground">
                    {stock}
                  </TableCell>
                  <TableCell className="tabular-nums font-medium">
                    {formatPKR(p.defaultSalePrice)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={
                        p.isActive
                          ? "border-transparent bg-emerald-50 text-emerald-700"
                          : ""
                      }
                      variant="secondary"
                    >
                      {p.isActive ? t("active") : t("off")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-2">
                      <Link href={`/products/${p._id}/edit`}>
                        <Button size="sm" variant="outline">
                          {t("edit")}
                        </Button>
                      </Link>
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => onDelete(p._id)}
                      >
                        {t("delete")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </PageCard>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
