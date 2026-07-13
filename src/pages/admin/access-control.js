import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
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

export default function AccessControlPage() {
  const [shops, setShops] = useState([]);

  async function load() {
    const res = await fetch("/api/admin/shops");
    const data = await res.json();
    setShops(data.shops || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function setAccess(shopId, accessStatus) {
    const res = await fetch(`/api/admin/shops/${shopId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accessOnly: true, accessStatus }),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    toast.success(`Shop ${accessStatus}`);
    load();
  }

  return (
    <AppShell variant="admin" title="Access Control">
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Shop</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>End date</TableHead>
              <TableHead>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shops.map((s) => {
              const expired =
                s.accessEndDate && new Date() > new Date(s.accessEndDate);
              return (
                <TableRow key={s._id}>
                  <TableCell>
                    <Link className="underline" href={`/admin/shops/${s._id}`}>
                      {s.shopName}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        s.accessStatus === "ACTIVE" && !expired
                          ? "default"
                          : "secondary"
                      }
                    >
                      {s.accessStatus}
                      {expired ? " / EXPIRED" : ""}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {s.accessEndDate
                      ? new Date(s.accessEndDate).toLocaleDateString()
                      : "-"}
                  </TableCell>
                  <TableCell className="space-x-2">
                    <Button size="sm" onClick={() => setAccess(s._id, "ACTIVE")}>
                      Enable
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => setAccess(s._id, "BLOCKED")}
                    >
                      Disable
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SUPER_ADMIN"] });
}
