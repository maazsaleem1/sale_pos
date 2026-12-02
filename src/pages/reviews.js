import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Star } from "lucide-react";
import {
  AppShell,
  AccessBlocked,
  formatDateTime,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

const FILTERS = ["pending", "approved", "rejected", "All"];

export default function ReviewsPage({ shopAccessOk }) {
  const { t } = useLanguage();
  const [reviews, setReviews] = useState([]);
  const [status, setStatus] = useState("pending");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (status) params.set("status", status);
    if (q.trim()) params.set("q", q.trim());
    const res = await fetch(`/api/reviews?${params}`);
    const data = await res.json();
    setLoading(false);
    if (!res.ok) return toast.error(data.error || "Failed");
    setReviews(data.reviews || []);
  }

  useEffect(() => {
    if (!shopAccessOk) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const params = new URLSearchParams();
      if (status) params.set("status", status);
      if (q.trim()) params.set("q", q.trim());
      const res = await fetch(`/api/reviews?${params}`);
      const data = await res.json();
      if (cancelled) return;
      setLoading(false);
      if (!res.ok) {
        toast.error(data.error || "Failed");
        return;
      }
      setReviews(data.reviews || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [shopAccessOk, status]);

  async function applyAction() {
    if (!confirmTarget) return;
    const { review, action } = confirmTarget;

    if (action === "delete") {
      const res = await fetch(`/api/reviews?id=${review._id || review.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) return toast.error(data.error || "Failed");
      toast.success(t("reviewDeleted"));
    } else {
      const res = await fetch("/api/reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: review._id || review.id,
          status: action,
        }),
      });
      const data = await res.json();
      if (!res.ok) return toast.error(data.error || "Failed");
      toast.success(t("reviewStatusUpdated", { status: action }));
    }

    setConfirmTarget(null);
    load();
  }

  if (!shopAccessOk) return <AccessBlocked />;

  return (
    <AppShell title={t("reviews")}>
      <p className="mb-4 text-sm text-muted-foreground">{t("reviewsHint")}</p>

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((s) => (
          <Button
            key={s}
            type="button"
            size="sm"
            variant={status === s ? "default" : "outline"}
            onClick={() => setStatus(s)}
          >
            {s === "All" ? t("all") : s}
          </Button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          className="max-w-sm"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t("searchReviews")}
        />
        <Button type="button" variant="outline" onClick={load} disabled={loading}>
          {t("search")}
        </Button>
      </div>

      <div className="space-y-3">
        {reviews.map((r) => (
          <article
            key={String(r._id)}
            className="rounded-2xl border border-border bg-card p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="flex size-9 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                    {(r.customerName || "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <p className="font-medium">{r.customerName}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.customerEmail || "-"}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {r.productName}
                </p>
                <div className="mt-1 flex items-center gap-1 text-amber-500">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`size-3.5 ${i < (r.rating || 0) ? "fill-current" : "opacity-30"}`}
                    />
                  ))}
                </div>
                {r.reviewTitle ? (
                  <h3 className="mt-2 text-sm font-semibold">{r.reviewTitle}</h3>
                ) : null}
                <p className="mt-1 text-sm">{r.reviewText}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  {formatDateTime(r.createdAt)} ·{" "}
                  <Badge variant="secondary">{r.status}</Badge>
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {r.status === "pending" ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() =>
                        setConfirmTarget({ review: r, action: "approved" })
                      }
                    >
                      {t("approve")}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setConfirmTarget({ review: r, action: "rejected" })
                      }
                    >
                      {t("reject")}
                    </Button>
                  </>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="text-rose-600"
                  onClick={() =>
                    setConfirmTarget({ review: r, action: "delete" })
                  }
                >
                  {t("delete")}
                </Button>
              </div>
            </div>
          </article>
        ))}
        {!reviews.length ? (
          <p className="rounded-2xl border border-dashed border-border py-12 text-center text-sm text-muted-foreground">
            {t("noReviews")}
          </p>
        ) : null}
      </div>

      <ConfirmDialog
        open={!!confirmTarget}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
        title={
          confirmTarget?.action === "delete"
            ? t("confirmDeleteReview")
            : t("confirmReviewStatus", {
                status: confirmTarget?.action || "",
              })
        }
        confirmLabel={
          confirmTarget?.action === "delete"
            ? t("delete")
            : confirmTarget?.action || t("confirm")
        }
        onConfirm={applyAction}
      />
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
