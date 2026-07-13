import { useEffect, useState } from "react";
import { AppShell, formatPKR } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

export default function AdminDashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {});
  }, []);

  return (
    <AppShell variant="admin" title="Admin Dashboard">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: "Total shops", value: data?.totalShops ?? "-" },
          { label: "Active shops", value: data?.activeShops ?? "-" },
          { label: "Blocked / expired", value: data?.blockedShops ?? "-" },
          {
            label: "Monthly expected",
            value: formatPKR(data?.monthlyExpected),
          },
          {
            label: `Payments (${data?.paymentMonth || "..."})`,
            value: formatPKR(data?.paymentsReceived),
          },
          { label: "Unpaid shops", value: data?.unpaidCount ?? "-" },
        ].map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {s.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-start text-2xl font-semibold tracking-tight">
                <span dir="ltr" className="inline-block">
                  {s.value}
                </span>
              </p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recently created shops</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Shop</TableHead>
                  <TableHead>Market</TableHead>
                  <TableHead>Access</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.recentShops || []).map((s) => (
                  <TableRow key={s._id}>
                    <TableCell>
                      <Link className="underline" href={`/admin/shops/${s._id}`}>
                        {s.shopName}
                      </Link>
                    </TableCell>
                    <TableCell>{s.marketName}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          s.accessStatus === "ACTIVE" ? "default" : "secondary"
                        }
                      >
                        {s.accessStatus}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Unpaid this month</CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Shop</TableHead>
                  <TableHead>Fee</TableHead>
                  <TableHead>Phone</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(data?.unpaidShops || []).map((s) => (
                  <TableRow key={s._id}>
                    <TableCell>{s.shopName}</TableCell>
                    <TableCell>{formatPKR(s.monthlyFee)}</TableCell>
                    <TableCell>{s.phone}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SUPER_ADMIN"] });
}
