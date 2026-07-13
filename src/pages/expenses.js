import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AppShell,
  AccessBlocked,
  formatPKR,
  PageCard,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

function todayYmd() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function ExpensesPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [date, setDate] = useState(todayYmd());
  const [expenses, setExpenses] = useState([]);
  const [dayTotal, setDayTotal] = useState(0);
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState("");
  const [form, setForm] = useState({
    category: "",
    title: "",
    amount: "",
    note: "",
  });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);

  async function loadCategories() {
    const res = await fetch("/api/expense-categories");
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    const list = data.categories || [];
    setCategories(list);
    setForm((f) => {
      if (f.category) return f;
      return { ...f, category: list[0]?.name || "" };
    });
  }

  async function load(d = date) {
    const res = await fetch(`/api/expenses?date=${encodeURIComponent(d)}`);
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    setExpenses(data.expenses || []);
    setDayTotal(data.dayTotal || 0);
  }

  useEffect(() => {
    if (!shopAccessOk) return;
    loadCategories();
  }, [shopAccessOk]);

  useEffect(() => {
    if (shopAccessOk) load(date);
  }, [shopAccessOk, date]);

  function resetForm() {
    setEditingId(null);
    setForm({
      category: categories[0]?.name || "",
      title: "",
      amount: "",
      note: "",
    });
  }

  async function addCategory() {
    const name = newCategory.trim();
    if (!name) return toast.error(t("categoryNameRequired"));
    const res = await fetch("/api/expense-categories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    toast.success(t("categoryAdded"));
    setNewCategory("");
    await loadCategories();
    setForm((f) => ({ ...f, category: data.category.name }));
  }

  async function onSubmit(e) {
    e.preventDefault();
    if (!form.category) return toast.error(t("selectCategory"));
    setLoading(true);
    const wasEditing = Boolean(editingId);
    const payload = {
      expenseDate: date,
      category: form.category,
      title: form.title,
      amount: Number(form.amount),
      note: form.note || "",
    };
    const res = await fetch("/api/expenses", {
      method: wasEditing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        wasEditing ? { id: editingId, ...payload } : payload
      ),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return toast.error(data.error);
    toast.success(wasEditing ? t("expenseUpdated") : t("expenseAdded"));
    setEditingId(null);
    setForm({
      category: categories[0]?.name || form.category || "",
      title: "",
      amount: "",
      note: "",
    });
    await load(date);
  }

  async function onDelete(id) {
    if (!confirm(t("confirmDeleteExpense"))) return;
    const res = await fetch(`/api/expenses?id=${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) return toast.error(data.error);
    toast.success(t("expenseDeleted"));
    if (editingId === id) resetForm();
    await load(date);
  }

  function startEdit(row) {
    setEditingId(String(row._id));
    setForm({
      category: row.category,
      title: row.title,
      amount: String(row.amount),
      note: row.note || "",
    });
  }

  const categoryOptions = [...categories];
  if (
    form.category &&
    !categoryOptions.some((c) => c.name === form.category)
  ) {
    categoryOptions.unshift({ _id: "current", name: form.category });
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("expenses")}>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label>{t("date")}</Label>
          <Input
            type="date"
            value={date}
            onChange={(e) => {
              setEditingId(null);
              setForm({
                category: categories[0]?.name || "",
                title: "",
                amount: "",
                note: "",
              });
              setDate(e.target.value);
            }}
          />
        </div>
        <div className="rounded-lg border border-border bg-card px-4 py-2 text-sm">
          <span className="text-muted-foreground">{t("dayTotal")}: </span>
          <span className="font-semibold tabular-nums" dir="ltr">
            {formatPKR(dayTotal)}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {t("showingForDate")}: <span dir="ltr">{date}</span>
        </p>
      </div>

      <PageCard className="mb-4 p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-end gap-2 border-b border-border pb-4">
          <div className="min-w-[180px] flex-1 space-y-1">
            <Label>{t("newExpenseCategory")}</Label>
            <Input
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder={t("categoryPlaceholder")}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addCategory();
                }
              }}
            />
          </div>
          <Button type="button" variant="outline" onClick={addCategory}>
            {t("addCategory")}
          </Button>
        </div>

        {editingId ? (
          <p className="mb-3 text-sm font-medium text-emerald-600">
            {t("editingExpense")}
          </p>
        ) : null}

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label>{t("category")}</Label>
              <Select
                value={form.category || undefined}
                onValueChange={(v) => setForm((f) => ({ ...f, category: v }))}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder={t("selectCategory")}>
                    {form.category || t("selectCategory")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {categoryOptions.map((c) => (
                    <SelectItem key={String(c._id)} value={c.name}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>{t("title")}</Label>
              <Input
                required
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
                placeholder={t("expenseTitleHint")}
              />
            </div>
            <div className="space-y-1">
              <Label>{t("amount")}</Label>
              <Input
                required
                type="number"
                min={0}
                value={form.amount}
                onChange={(e) =>
                  setForm((f) => ({ ...f, amount: e.target.value }))
                }
              />
            </div>
            <div className="space-y-1">
              <Label>{t("note")}</Label>
              <Input
                value={form.note}
                onChange={(e) =>
                  setForm((f) => ({ ...f, note: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={loading}>
              {loading
                ? t("saving")
                : editingId
                  ? t("update")
                  : t("addExpense")}
            </Button>
            {editingId ? (
              <Button type="button" variant="outline" onClick={resetForm}>
                {t("cancel")}
              </Button>
            ) : null}
          </div>
        </form>
      </PageCard>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="border-b border-border px-4 py-3 text-sm font-medium">
          {t("expensesForDay")}{" "}
          <span className="text-muted-foreground" dir="ltr">
            {date}
          </span>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("category")}</TableHead>
              <TableHead>{t("title")}</TableHead>
              <TableHead>{t("amount")}</TableHead>
              <TableHead>{t("note")}</TableHead>
              <TableHead className="text-end">{t("actions")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {expenses.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className="h-24 text-center text-muted-foreground"
                >
                  {t("noExpensesToday")}
                </TableCell>
              </TableRow>
            ) : null}
            {expenses.map((row) => (
              <TableRow
                key={row._id}
                className={
                  editingId === String(row._id) ? "bg-muted/50" : undefined
                }
              >
                <TableCell>{row.category}</TableCell>
                <TableCell className="font-medium">{row.title}</TableCell>
                <TableCell className="tabular-nums" dir="ltr">
                  {formatPKR(row.amount)}
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {row.note || "-"}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(row)}
                    >
                      {t("edit")}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => onDelete(row._id)}
                    >
                      {t("delete")}
                    </Button>
                  </div>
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
