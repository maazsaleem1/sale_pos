import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell, AccessBlocked } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function CatalogPage({ title, endpoint, keyName, shopAccessOk }) {
  const [items, setItems] = useState([]);
  const [name, setName] = useState("");

  async function load() {
    const res = await fetch(endpoint);
    const data = await res.json();
    setItems(data[keyName] || []);
  }

  useEffect(() => {
    if (shopAccessOk) load();
  }, [shopAccessOk]);

  async function add(e) {
    e.preventDefault();
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    setName("");
    toast.success("Added");
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={title}>
      <form onSubmit={add} className="mb-4 flex max-w-md gap-2">
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={`New ${title.slice(0, -1).toLowerCase()}`}
          required
        />
        <Button type="submit">Add</Button>
      </form>
      <div className="max-w-md overflow-hidden rounded-lg border border-border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((i) => (
              <TableRow key={i._id}>
                <TableCell>{i.name}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </AppShell>
  );
}

export default function BrandsPage(props) {
  return (
    <CatalogPage
      title="Brands"
      endpoint="/api/brands"
      keyName="brands"
      {...props}
    />
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
