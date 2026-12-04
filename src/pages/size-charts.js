import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Pencil, Plus, Ruler, Trash2 } from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  PRESET_PRODUCT_TYPES,
  getSizeGuideTemplate,
  resolveSizeGuideTemplateKey,
} from "@/lib/product-types";

const DEFAULT_TYPE = "Trouser";

function blankForm(productType = DEFAULT_TYPE) {
  const tpl = getSizeGuideTemplate(productType);
  return {
    name: "",
    categoryLabel: productType,
    unit: "inches",
    columns: tpl.columns,
    rows: tpl.rows,
  };
}

function uniqNames(names) {
  const seen = new Set();
  const out = [];
  for (const raw of names) {
    const name = String(raw || "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
  }
  return out;
}

export default function SizeChartsPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [charts, setCharts] = useState([]);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [deleteTarget, setDeleteTarget] = useState(null);

  async function loadCategories() {
    try {
      const res = await fetch("/api/categories");
      const data = await res.json();
      if (!res.ok) return;
      const all = data.categories || [];
      const withProducts = all.filter((c) => (c.productCount || 0) > 0);
      const source = withProducts.length ? withProducts : all;
      setCategoryOptions(
        uniqNames(source.map((c) => c.name).filter(Boolean)).sort((a, b) =>
          a.localeCompare(b),
        ),
      );
    } catch {
      /* keep empty suggestions */
    }
  }

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/size-charts");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setCharts(data.charts || []);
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
      await Promise.all([load(), loadCategories()]);
    })();
    return () => {
      cancelled = true;
    };
  }, [shopAccessOk]);

  const categorySuggestions = uniqNames([
    ...categoryOptions,
    ...charts.map((c) => c.categoryLabel),
    form.categoryLabel,
  ]).sort((a, b) => a.localeCompare(b));

  const typeSelectOptions = uniqNames([
    ...PRESET_PRODUCT_TYPES.map((pt) => pt.value),
    ...categorySuggestions,
  ]);

  function resetForm() {
    setEditingId(null);
    setForm(blankForm());
  }

  function applyTypeTemplate(productType, { keepName = true } = {}) {
    const tpl = getSizeGuideTemplate(productType);
    setForm((f) => ({
      ...f,
      name: keepName ? f.name : "",
      categoryLabel: productType,
      columns: tpl.columns,
      rows: tpl.rows,
    }));
  }

  function onProductTypeChange(productType) {
    if (editingId) {
      applyTypeTemplate(productType);
      toast.message(t("sizeChartTemplateApplied"), {
        description: t(
          resolveSizeGuideTemplateKey(productType) === "bottoms"
            ? "sizeChartTemplateBottoms"
            : "sizeChartTemplateTops",
        ),
      });
      return;
    }
    applyTypeTemplate(productType);
  }

  function startEdit(chart) {
    setEditingId(chart._id || chart.id);
    const fallback = getSizeGuideTemplate(chart.categoryLabel || DEFAULT_TYPE);
    setForm({
      name: chart.name || "",
      categoryLabel: chart.categoryLabel || DEFAULT_TYPE,
      unit: chart.unit === "cm" ? "cm" : "inches",
      columns:
        Array.isArray(chart.columns) && chart.columns.length
          ? [...chart.columns]
          : fallback.columns,
      rows:
        Array.isArray(chart.rows) && chart.rows.length
          ? chart.rows.map((r) => ({ ...r }))
          : fallback.rows.map((r) => ({ ...r })),
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function setColumnName(index, value) {
    setForm((f) => {
      const oldName = f.columns[index];
      const columns = [...f.columns];
      columns[index] = value;
      const rows = f.rows.map((row) => {
        const next = { ...row };
        next[value] = row[oldName] ?? "";
        if (value !== oldName) delete next[oldName];
        return next;
      });
      return { ...f, columns, rows };
    });
  }

  function setCell(rowIndex, col, value) {
    setForm((f) => {
      const rows = f.rows.map((r, i) =>
        i === rowIndex ? { ...r, [col]: value } : r,
      );
      return { ...f, rows };
    });
  }

  function addRow() {
    setForm((f) => ({
      ...f,
      rows: [...f.rows, Object.fromEntries(f.columns.map((c) => [c, ""]))],
    }));
  }

  function removeRow(index) {
    setForm((f) => ({
      ...f,
      rows: f.rows.filter((_, i) => i !== index),
    }));
  }

  function addColumn() {
    setForm((f) => {
      if (f.columns.length >= 12) {
        toast.error(t("sizeChartMaxColumns"));
        return f;
      }
      const name = `Col ${f.columns.length}`;
      return {
        ...f,
        columns: [...f.columns, name],
        rows: f.rows.map((r) => ({ ...r, [name]: "" })),
      };
    });
  }

  function removeColumn() {
    setForm((f) => {
      if (f.columns.length <= 1) return f;
      const removed = f.columns[f.columns.length - 1];
      return {
        ...f,
        columns: f.columns.slice(0, -1),
        rows: f.rows.map((r) => {
          const next = { ...r };
          delete next[removed];
          return next;
        }),
      };
    });
  }

  async function onSave(e) {
    e.preventDefault();
    if (!form.name.trim()) return toast.error(t("sizeChartNameRequired"));
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      categoryLabel: form.categoryLabel.trim(),
      unit: form.unit,
      columns: form.columns,
      rows: form.rows,
    };
    const res = await fetch("/api/size-charts", {
      method: editingId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return toast.error(data.error || "Failed");
    toast.success(editingId ? t("sizeChartUpdated") : t("sizeChartCreated"));
    resetForm();
    load();
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    const id = deleteTarget._id || deleteTarget.id;
    const res = await fetch(`/api/size-charts?id=${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error || "Failed");
    toast.success(t("sizeChartDeleted"));
    if (String(editingId) === String(id)) resetForm();
    setDeleteTarget(null);
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("sizeCharts")}>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("sizeChartsHint")}
      </p>

      <form
        onSubmit={onSave}
        className="mb-8 space-y-4 rounded-2xl border border-border bg-card p-4 md:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold">
            {editingId ? t("editSizeChart") : t("createSizeChart")}
          </h2>
          {editingId ? (
            <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
              {t("cancel")}
            </Button>
          ) : null}
        </div>

        <div className="space-y-1">
          <Label>{t("sizeChartName")}</Label>
          <Input
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            placeholder="e.g. Men's Baggy Trouser"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>{t("sizeChartCategory")}</Label>
            <Select
              value={form.categoryLabel || DEFAULT_TYPE}
              onValueChange={onProductTypeChange}
            >
              <SelectTrigger>
                <SelectValue placeholder={t("sizeChartCategoryPlaceholder")} />
              </SelectTrigger>
              <SelectContent>
                {typeSelectOptions.map((value) => {
                  const preset = PRESET_PRODUCT_TYPES.find(
                    (pt) => pt.value === value,
                  );
                  const label = preset?.label || value;
                  const kind = resolveSizeGuideTemplateKey(value);
                  return (
                    <SelectItem key={value} value={value}>
                      {label}
                      <span className="ml-2 text-xs text-muted-foreground">
                        {kind === "bottoms"
                          ? t("sizeChartTemplateBottomsShort")
                          : t("sizeChartTemplateTopsShort")}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {resolveSizeGuideTemplateKey(form.categoryLabel) === "bottoms"
                ? t("sizeChartTemplateBottoms")
                : t("sizeChartTemplateTops")}
            </p>
          </div>
          <div className="space-y-1">
            <Label>{t("measurementUnit")}</Label>
            <Select
              value={form.unit}
              onValueChange={(v) => setForm((f) => ({ ...f, unit: v }))}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inches">{t("inches")}</SelectItem>
                <SelectItem value="cm">{t("centimeters")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40">
                {form.columns.map((col, i) => (
                  <th key={i} className="p-2 text-left font-medium">
                    <Input
                      value={col}
                      onChange={(e) => setColumnName(i, e.target.value)}
                      className="h-8 min-w-[72px]"
                      disabled={i === 0}
                    />
                  </th>
                ))}
                <th className="w-10 p-2" />
              </tr>
            </thead>
            <tbody>
              {form.rows.map((row, ri) => (
                <tr key={ri} className="border-b border-border last:border-0">
                  {form.columns.map((col) => (
                    <td key={col} className="p-2">
                      <Input
                        value={row[col] ?? ""}
                        onChange={(e) => setCell(ri, col, e.target.value)}
                        className="h-8"
                      />
                    </td>
                  ))}
                  <td className="p-2">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => removeRow(ri)}
                      disabled={form.rows.length <= 1}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={addRow}>
            <Plus className="size-3.5" />
            {t("addSizeRow")}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={addColumn}>
            <Plus className="size-3.5" />
            {t("addColumn")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={removeColumn}
            disabled={form.columns.length <= 1}
          >
            {t("removeColumn")}
          </Button>
        </div>

        <Button type="submit" disabled={saving} className="w-full sm:w-auto">
          {saving ? "…" : editingId ? t("save") : t("saveSizeChart")}
        </Button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("sizeChartName")}</TableHead>
              <TableHead>{t("sizeChartCategory")}</TableHead>
              <TableHead>{t("measurementUnit")}</TableHead>
              <TableHead>{t("sizes")}</TableHead>
              <TableHead>{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground">
                  …
                </TableCell>
              </TableRow>
            ) : charts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <Ruler className="size-4" />
                    {t("noSizeChartsYet")}
                  </span>
                </TableCell>
              </TableRow>
            ) : (
              charts.map((c) => (
                <TableRow key={String(c._id || c.id)}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.categoryLabel || "—"}</TableCell>
                  <TableCell>
                    <Badge variant="outline">{c.unit}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {(c.rows || []).length} × {(c.columns || []).length}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => startEdit(c)}
                      >
                        <Pencil className="size-3.5" />
                        {t("edit")}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => setDeleteTarget(c)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={t("delete")}
        description={
          deleteTarget
            ? t("confirmDeleteSizeChart", { name: deleteTarget.name })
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
