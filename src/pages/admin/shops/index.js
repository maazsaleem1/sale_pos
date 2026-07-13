import { useEffect, useState } from "react";
import Link from "next/link";
import { AppShell, formatPKR } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export default function AdminShopsPage() {
  const [shops, setShops] = useState([]);

  useEffect(() => {
    fetch("/api/admin/shops")
      .then((r) => r.json())
      .then((d) => setShops(d.shops || []));
  }, []);

  return (
    <AppShell variant="admin" title="Shops">
      <div className="mb-4 flex justify-end">
        <Link href="/admin/shops/create">
          <Button type="button">Create shop</Button>
        </Link>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Shop</TableHead>
              <TableHead>Owner</TableHead>
              <TableHead>Market</TableHead>
              <TableHead>Fee</TableHead>
              <TableHead>Access</TableHead>
              <TableHead>Ends</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shops.map((s) => (
              <TableRow key={s._id}>
                <TableCell>
                  <Link className="font-medium underline" href={`/admin/shops/${s._id}`}>
                    {s.shopName}
                  </Link>
                </TableCell>
                <TableCell>{s.ownerName}</TableCell>
                <TableCell>{s.marketName}</TableCell>
                <TableCell>{formatPKR(s.monthlyFee)}</TableCell>
                <TableCell>
                  <Badge variant={s.accessStatus === "ACTIVE" ? "default" : "secondary"}>
                    {s.accessStatus}
                  </Badge>
                </TableCell>
                <TableCell>
                  {s.accessEndDate
                    ? new Date(s.accessEndDate).toLocaleDateString()
                    : "-"}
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
