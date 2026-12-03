import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ChevronRight, FolderTree, Plus, Trash2 } from "lucide-react";
import { AppShell, AccessBlocked } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function TreeNode({ node, depth, onAddChild, onDelete, t }) {
  const [open, setOpen] = useState(depth < 2);
  const hasKids = (node.children || []).length > 0;

  return (
    <div className="border-b border-border last:border-0">
      <div
        className="flex flex-wrap items-center gap-2 py-2"
        style={{ paddingLeft: depth * 16 }}
      >
        {hasKids ? (
          <button
            type="button"
            className="text-muted-foreground"
            onClick={() => setOpen((v) => !v)}
            aria-label="toggle"
          >
            <ChevronRight
              className={`size-4 transition ${open ? "rotate-90" : ""}`}
            />
          </button>
        ) : (
          <span className="inline-block size-4" />
        )}
        <span className="font-medium">{node.name}</span>
        <Badge variant="outline" className="text-[10px]">
          {node.slug}
        </Badge>
        {node.special === "newArrival" ? (
          <Badge variant="secondary">{t("isNewArrival")}</Badge>
        ) : null}
        {node.sizeChart ? (
          <Badge variant="outline">{node.sizeChart}</Badge>
        ) : null}
        <span className="text-xs text-muted-foreground">
          {node.productCount != null ? `${node.productCount} products` : null}
        </span>
        <div className="ml-auto flex gap-1">
          {node.special !== "newArrival" ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onAddChild(node)}
            >
              <Plus className="size-3.5" />
              {t("addChild")}
            </Button>
          ) : null}
          {node.special !== "newArrival" && !hasKids ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="text-destructive"
              onClick={() => onDelete(node)}
            >
              <Trash2 className="size-3.5" />
            </Button>
          ) : null}
        </div>
      </div>
      {open && hasKids
        ? node.children.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              onAddChild={onAddChild}
              onDelete={onDelete}
              t={t}
            />
          ))
        : null}
    </div>
  );
}

export default function WebsiteMenuPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [tree, setTree] = useState([]);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState("__root");
  const [sizeChart, setSizeChart] = useState("__inherit");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/website-categories");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setTree(data.tree || []);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!shopAccessOk) return;
    let cancelled = false;
    (async () => {
      if (cancelled) return;
      await load();
    })();
    return () => {
      cancelled = true;
    };
  }, [shopAccessOk]);

  const flatParents = [];
  function walk(nodes, prefix = "") {
    for (const n of nodes || []) {
      if (n.special === "newArrival") continue;
      flatParents.push({
        id: n.id,
        label: prefix ? `${prefix} › ${n.name}` : n.name,
      });
      walk(n.children, prefix ? `${prefix} › ${n.name}` : n.name);
    }
  }
  walk(tree);

  async function onAdd(e) {
    e.preventDefault();
    if (!name.trim()) return toast.error(t("nameRequired"));
    setSaving(true);
    const res = await fetch("/api/website-categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        parentId: parentId === "__root" ? null : parentId,
        sizeChart: sizeChart === "__inherit" ? null : sizeChart,
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return toast.error(data.error || "Failed");
    toast.success(t("websiteMenuAdded"));
    setName("");
    setParentId("__root");
    setSizeChart("__inherit");
    load();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const res = await fetch(`/api/website-categories?id=${deleteTarget.id}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error || "Failed");
    toast.success(t("websiteMenuDeleted"));
    setDeleteTarget(null);
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("websiteMenu")}>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("websiteMenuHint")}
      </p>

      <form
        onSubmit={onAdd}
        className="mb-6 grid gap-3 rounded-2xl border border-border p-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <div className="space-y-1 sm:col-span-2 lg:col-span-1">
          <Label>{t("name")}</Label>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Dropshoulder"
          />
        </div>
        <div className="space-y-1">
          <Label>{t("parentCategory")}</Label>
          <Select value={parentId} onValueChange={setParentId}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__root">{t("topLevel")}</SelectItem>
              {flatParents.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>{t("sizeChart")}</Label>
          <Select value={sizeChart} onValueChange={setSizeChart}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__inherit">{t("sizeChartInherit")}</SelectItem>
              <SelectItem value="alpha">S–XXXL</SelectItem>
              <SelectItem value="waist">28–44</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-end">
          <Button type="submit" disabled={saving} className="w-full">
            <Plus className="size-4" />
            {t("add")}
          </Button>
        </div>
      </form>

      <div className="rounded-2xl border border-border p-3">
        <div className="mb-2 flex items-center gap-2 text-sm font-medium">
          <FolderTree className="size-4" />
          {t("websiteMenuTree")}
          {loading ? <span className="text-muted-foreground">…</span> : null}
        </div>
        {tree.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            {t("websiteMenuEmpty")}
          </p>
        ) : (
          tree.map((node) => (
            <TreeNode
              key={node.id}
              node={node}
              depth={0}
              onAddChild={(n) => {
                setParentId(n.id);
                setName("");
              }}
              onDelete={setDeleteTarget}
              t={t}
            />
          ))
        )}
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={t("delete")}
        description={
          deleteTarget
            ? t("confirmDeleteWebsiteMenu", { name: deleteTarget.name })
            : ""
        }
        confirmLabel={t("delete")}
        onConfirm={confirmDelete}
        destructive
      />
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
