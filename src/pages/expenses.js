import { useEffect, useMemo, useState } from "react";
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
import { Skeleton } from "@/components/ui/skeleton";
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
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { AmountInWords } from "@/components/ui/AmountInWords";
import { cn } from "@/lib/utils";

const MONTHS = [
  { value: 1, key: "month_1" },
  { value: 2, key: "month_2" },
  { value: 3, key: "month_3" },
  { value: 4, key: "month_4" },
  { value: 5, key: "month_5" },
  { value: 6, key: "month_6" },
  { value: 7, key: "month_7" },
  { value: 8, key: "month_8" },
  { value: 9, key: "month_9" },
  { value: 10, key: "month_10" },
  { value: 11, key: "month_11" },
  { value: 12, key: "month_12" },
];

function todayYmd() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function ExpenseShimmer() {
  return (
    <div className="space-y-3 p-4">
      <div className="flex gap-3">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-8 flex-1" />
      </div>
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="grid grid-cols-[1fr_1.2fr_0.8fr_1fr_100px] gap-3"
        >
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ))}
    </div>
  );
}

export default function ExpensesPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const now = new Date();
  const [view, setView] = useState("day"); // day | month | range
  const [date, setDate] = useState(todayYmd());
  const [from, setFrom] = useState(
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`,
  );
  const [to, setTo] = useState(todayYmd());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());

  const [expenses, setExpenses] = useState([]);
  const [byDay, setByDay] = useState([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState([]);
  const [newCategory, setNewCategory] = useState("");
  const [form, setForm] = useState({
    category: "",
    title: "",
    amount: "",
    note: "",
  });
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [deleteId, setDeleteId] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y, y - 1, y - 2];
  }, []);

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

  async function loadList() {
    setLoadingList(true);
    try {
      let url = `/api/expenses?date=${encodeURIComponent(date)}`;
      if (view === "month") {
        url = `/api/expenses?year=${year}&month=${month}`;
      } else if (view === "range") {
        url = `/api/expenses?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
      }
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error);
        return;
      }
      setExpenses(data.expenses || []);
      setByDay(data.byDay || []);
      setTotal(data.total ?? data.dayTotal ?? 0);
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    if (!shopAccessOk) return;
    loadCategories();
  }, [shopAccessOk]);

  useEffect(() => {
    if (!shopAccessOk) return;
    loadList();
  }, [shopAccessOk, view, date, from, to, month, year]);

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
    setSaving(true);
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
        wasEditing ? { id: editingId, ...payload } : payload,
      ),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) return toast.error(data.error);
    toast.success(wasEditing ? t("expenseUpdated") : t("expenseAdded"));
    resetForm();
    setForm({
      category: categories[0]?.name || form.category || "",
      title: "",
      amount: "",
      note: "",
    });
    await loadList();
  }

  async function confirmDeleteExpense() {
    if (!deleteId) return;
    setDeleting(true);
    const res = await fetch(`/api/expenses?id=${deleteId}`, {
      method: "DELETE",
    });
    const data = await res.json();
    setDeleting(false);
    if (!res.ok) return toast.error(data.error);
    setDeleteId(null);
    toast.success(t("expenseDeleted"));
    if (editingId === deleteId) resetForm();
    await loadList();
  }

  const deletingExpense = expenses.find(
    (e) => String(e._id) === String(deleteId),
  );

  function startEdit(row) {
    setEditingId(String(row._id));
    setDate(row.expenseDay || date);
    setForm({
      category: row.category,
      title: row.title,
      amount: String(row.amount),
      note: row.note || "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const categoryOptions = [...categories];
  if (form.category && !categoryOptions.some((c) => c.name === form.category)) {
    categoryOptions.unshift({ _id: "current", name: form.category });
  }

  const monthLabel = t(MONTHS.find((m) => m.value === month)?.key || "month_1");

  const listTitle =
    view === "month"
      ? `${t("expensesForMonth")} ${monthLabel} ${year}`
      : view === "range"
        ? `${t("expensesForRange")} ${from} → ${to}`
        : `${t("expensesForDay")} ${date}`;

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("expenses")}>
      <p className="mb-4 text-sm text-muted-foreground">
        {t("expensesSubtitle")}
      </p>

      {/* Filters */}
      <div className="mb-4 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="mb-3 flex flex-wrap gap-2">
          {[
            { id: "day", label: t("viewDay") },
            { id: "month", label: t("viewMonth") },
            { id: "range", label: t("viewRange") },
          ].map((tab) => (
            <Button
              key={tab.id}
              type="button"
              size="sm"
              variant={view === tab.id ? "default" : "outline"}
              className={cn(
                view === tab.id &&
                  "bg-emerald-600 text-white hover:bg-emerald-600/90",
              )}
              onClick={() => {
                setEditingId(null);
                setView(tab.id);
              }}
            >
              {tab.label}
            </Button>
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {view === "day" ? (
            <div className="space-y-1">
              <Label>{t("date")}</Label>
              <Input
                type="date"
                value={date}
                onChange={(e) => {
                  setEditingId(null);
                  setDate(e.target.value);
                }}
              />
            </div>
          ) : null}

          {view === "month" ? (
            <>
              <div className="space-y-1">
                <Label>{t("month")}</Label>
                <Select
                  value={String(month)}
                  onValueChange={(v) => setMonth(Number(v))}
                >
                  <SelectTrigger className="w-[150px]">
                    <SelectValue>{monthLabel}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {MONTHS.map((m) => (
                      <SelectItem key={m.value} value={String(m.value)}>
                        {t(m.key)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>{t("year")}</Label>
                <Select
                  value={String(year)}
                  onValueChange={(v) => setYear(Number(v))}
                >
                  <SelectTrigger className="w-[110px]">
                    <SelectValue>{String(year)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {years.map((y) => (
                      <SelectItem key={y} value={String(y)}>
                        {y}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : null}

          {view === "range" ? (
            <>
              <div className="space-y-1">
                <Label>{t("from")}</Label>
                <Input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label>{t("to")}</Label>
                <Input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
            </>
          ) : null}

          <div className="rounded-lg border border-border bg-muted/40 px-4 py-2 text-sm">
            <span className="text-muted-foreground">
              {view === "day" ? t("dayTotal") : t("periodTotal")}:{" "}
            </span>
            {loadingList ? (
              <Skeleton className="ms-1 inline-block h-4 w-20 align-middle" />
            ) : (
              <span className="font-semibold tabular-nums" dir="ltr">
                {formatPKR(total)}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Add form — always uses selected entry date */}
      <PageCard className="mb-4 p-4 md:p-6">
        <div className="mb-4 flex flex-wrap items-end gap-2 border-b border-border pb-4">
          <div className="space-y-1">
            <Label>{t("entryDate")}</Label>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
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
              <AmountInWords value={form.amount} />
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
            <Button
              type="submit"
              disabled={saving}
              className="bg-emerald-600 text-white hover:bg-emerald-600/90"
            >
              {saving ? t("saving") : editingId ? t("update") : t("addExpense")}
            </Button>
            {editingId ? (
              <Button type="button" variant="outline" onClick={resetForm}>
                {t("cancel")}
              </Button>
            ) : null}
          </div>
        </form>
      </PageCard>

      {/* Month-wise day summary */}
      {view === "month" || view === "range" ? (
        <div className="mb-4 overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="border-b border-border px-4 py-3 text-sm font-medium">
            {t("dayWiseSummary")}
          </div>
          {loadingList ? (
            <ExpenseShimmer />
          ) : byDay.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">
              {t("noExpensesInPeriod")}
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("date")}</TableHead>
                  <TableHead>{t("entries")}</TableHead>
                  <TableHead>{t("amount")}</TableHead>
                  <TableHead className="text-end">{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {byDay.map((d) => (
                  <TableRow key={d.day}>
                    <TableCell className="font-medium" dir="ltr">
                      {d.day}
                    </TableCell>
                    <TableCell className="tabular-nums">{d.count}</TableCell>
                    <TableCell className="tabular-nums" dir="ltr">
                      {formatPKR(d.total)}
                    </TableCell>
                    <TableCell className="text-end">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setDate(d.day);
                          setView("day");
                        }}
                      >
                        {t("viewDay")}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      ) : null}

      {/* Detail list */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-4 py-3 text-sm font-medium">
          {listTitle}
        </div>
        {loadingList ? (
          <ExpenseShimmer />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                {(view === "month" || view === "range") && (
                  <TableHead>{t("date")}</TableHead>
                )}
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
                    colSpan={view === "day" ? 5 : 6}
                    className="h-24 text-center text-muted-foreground"
                  >
                    {t("noExpensesInPeriod")}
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
                  {(view === "month" || view === "range") && (
                    <TableCell
                      className="tabular-nums text-muted-foreground"
                      dir="ltr"
                    >
                      {row.expenseDay || "-"}
                    </TableCell>
                  )}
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
                        onClick={() => setDeleteId(row._id)}
                      >
                        {t("delete")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => {
          if (!open && !deleting) setDeleteId(null);
        }}
        title={t("deleteExpenseTitle")}
        description={
          deletingExpense
            ? t("deleteExpenseBody", { title: deletingExpense.title })
            : t("confirmDeleteExpense")
        }
        confirmLabel={t("delete")}
        loading={deleting}
        onConfirm={confirmDeleteExpense}
      />
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
