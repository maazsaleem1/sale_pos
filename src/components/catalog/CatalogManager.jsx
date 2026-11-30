import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { AppShell, AccessBlocked } from "@/components/layout/AppShell";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export function CatalogManager({
  shopAccessOk,
  titleKey,
  subtitleKey,
  endpoint,
  listKey,
  singularKey,
  emptyKey,
  placeholderKey,
}) {
  const { t } = useLanguage();
  const [items, setItems] = useState([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [deleteItem, setDeleteItem] = useState(null);
  const [deleting, setDeleting] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(endpoint);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setItems(data[listKey] || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (shopAccessOk) load();
  }, [shopAccessOk]);

  async function onAdd(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return toast.error(t("nameRequired"));
    setSaving(true);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: trimmed }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return toast.error(data.error);
    setName("");
    toast.success(t("itemAdded", { item: t(singularKey) }));
    load();
  }

  function startEdit(item) {
    setEditingId(item._id);
    setEditName(item.name);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
  }

  async function onSaveEdit(e) {
    e.preventDefault();
    const trimmed = editName.trim();
    if (!trimmed) return toast.error(t("nameRequired"));
    setSaving(true);
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: editingId, name: trimmed }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return toast.error(data.error);
    toast.success(t("itemUpdated", { item: t(singularKey) }));
    cancelEdit();
    load();
  }

  async function confirmDelete() {
    if (!deleteItem) return;
    setDeleting(true);
    const res = await fetch(`${endpoint}?id=${deleteItem._id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    setDeleting(false);
    if (!res.ok) return toast.error(data.error);
    toast.success(t("itemDeleted", { item: t(singularKey) }));
    if (editingId === deleteItem._id) cancelEdit();
    setDeleteItem(null);
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t(titleKey)}>
      <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 flex size-10 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
            <Tags className="size-5" />
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-foreground">
            {t(titleKey)}
          </h2>
          <p className="text-sm text-muted-foreground">{t(subtitleKey)}</p>
        </div>
        <Badge variant="secondary" className="w-fit tabular-nums">
          {items.length} {t(titleKey).toLowerCase()}
        </Badge>
      </div>

      <form
        onSubmit={onAdd}
        className="mb-6 rounded-xl border border-border bg-card p-4 shadow-sm"
      >
        <Label htmlFor="catalog-name" className="mb-2 block">
          {t("addNewItem", { item: t(singularKey).toLowerCase() })}
        </Label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Input
            id="catalog-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t(placeholderKey)}
            className="h-10 flex-1"
            required
          />
          <Button
            type="submit"
            disabled={saving}
            className="h-10 bg-emerald-600 text-white hover:bg-emerald-600/90"
          >
            <Plus className="size-4" />
            {saving ? t("saving") : t("add")}
          </Button>
        </div>
      </form>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("products")}</TableHead>
              <TableHead className="text-end">{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading && items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="h-24 text-center text-muted-foreground"
                >
                  {t("loading")}
                </TableCell>
              </TableRow>
            ) : null}
            {!loading && items.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={3}
                  className="h-28 text-center text-muted-foreground"
                >
                  {t(emptyKey)}
                </TableCell>
              </TableRow>
            ) : null}
            {items.map((item) => (
              <TableRow key={item._id}>
                <TableCell>
                  {editingId === item._id ? (
                    <form
                      onSubmit={onSaveEdit}
                      className="flex max-w-md flex-col gap-2 sm:flex-row"
                    >
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="h-9"
                        autoFocus
                        required
                      />
                      <div className="flex gap-2">
                        <Button type="submit" size="sm" disabled={saving}>
                          {t("update")}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={cancelEdit}
                        >
                          {t("cancel")}
                        </Button>
                      </div>
                    </form>
                  ) : (
                    <span className="font-medium">{item.name}</span>
                  )}
                </TableCell>
                <TableCell className="tabular-nums text-muted-foreground">
                  {item.productCount ?? 0}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(item)}
                      disabled={editingId === item._id}
                    >
                      <Pencil className="size-3.5" />
                      {t("edit")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => setDeleteItem(item)}
                    >
                      <Trash2 className="size-3.5" />
                      {t("delete")}
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={!!deleteItem}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteItem(null);
        }}
        title={t("confirmDeleteItem", {
          item: t(singularKey).toLowerCase(),
          name: deleteItem?.name || "",
        })}
        description={t("deleteCatalogBody", {
          item: t(singularKey).toLowerCase(),
          name: deleteItem?.name || "",
        })}
        confirmLabel={t("delete")}
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </AppShell>
  );
}
