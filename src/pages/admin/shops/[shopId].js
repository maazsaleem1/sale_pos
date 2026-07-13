import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import { toast } from "sonner";
import { AppShell, formatPKR } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function ShopDetailPage() {
  const router = useRouter();
  const { shopId } = router.query;
  const [data, setData] = useState(null);

  async function load() {
    if (!shopId) return;
    const res = await fetch(`/api/admin/shops/${shopId}`);
    const json = await res.json();
    if (res.ok) setData(json);
  }

  useEffect(() => {
    load();
  }, [shopId]);

  async function setAccess(accessStatus) {
    const res = await fetch(`/api/admin/shops/${shopId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessOnly: true, accessStatus }),
    });
    const json = await res.json();
    if (!res.ok) return toast.error(json.error);
    toast.success(`Access ${accessStatus}`);
    load();
  }

  if (!data?.shop) {
    return (
      <AppShell variant="admin" title="Shop">
        <p className="text-sm text-muted-foreground">Loading...</p>
      </AppShell>
    );
  }

  const { shop, owner, payments, salesSummary } = data;

  return (
    <AppShell variant="admin" title={shop.shopName}>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Shop details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
            <p>
              <span className="text-muted-foreground">Owner:</span> {shop.ownerName}
            </p>
            <p>
              <span className="text-muted-foreground">Phone:</span> {shop.phone}
            </p>
            <p>
              <span className="text-muted-foreground">Market:</span> {shop.marketName}
            </p>
            <p>
              <span className="text-muted-foreground">Fee:</span> {formatPKR(shop.monthlyFee)}
            </p>
            <p>
              <span className="text-muted-foreground">Access:</span>{" "}
              <Badge>{shop.accessStatus}</Badge>
            </p>
            <p>
              <span className="text-muted-foreground">Ends:</span>{" "}
              {new Date(shop.accessEndDate).toLocaleString()}
            </p>
            <p>
              <span className="text-muted-foreground">Login user:</span> {owner?.phone}
            </p>
            <p>
              <span className="text-muted-foreground">Sales:</span>{" "}
              {formatPKR(salesSummary.totalSales)} ({salesSummary.count} invoices)
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Access control</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-2">
            <Button onClick={() => setAccess("ACTIVE")}>Enable access</Button>
            <Button variant="destructive" onClick={() => setAccess("BLOCKED")}>
              Disable access
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Payment history</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((p) => (
                <TableRow key={p._id}>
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
        </CardContent>
      </Card>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SUPER_ADMIN"] });
}
