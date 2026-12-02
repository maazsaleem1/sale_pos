import { useState } from "react";
import { useSession } from "next-auth/react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import {
  AppShell,
  AccessBlocked,
  formatDateTime,
} from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export default function SettingsPage({ shopAccessOk }) {
  const { data: session } = useSession();
  const { t } = useLanguage();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!shopAccessOk) return <AccessBlocked />;

  async function handleChangePassword(e) {
    e.preventDefault();
    if (!newPassword || newPassword.length < 4) {
      return toast.error(t("passwordMinLength"));
    }
    if (newPassword !== confirmPassword) {
      return toast.error(t("passwordsDoNotMatch"));
    }
    setSaving(true);
    try {
      const res = await fetch("/api/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword, confirmPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || t("passwordChangeFailed"));
        return;
      }
      toast.success(t("passwordChanged"));
      setNewPassword("");
      setConfirmPassword("");
      setShowPassword(false);
    } catch {
      toast.error(t("passwordChangeFailed"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell title={t("settingsTitle")}>
      <div className="mx-auto grid max-w-lg gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("theme")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ThemeSwitcher showLabels />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("shopAccount")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <span className="text-muted-foreground">{t("shops")}:</span>{" "}
              {session?.user?.shopName}
            </p>
            {session?.user?.shopId ? (
              <p className="break-all">
                <span className="text-muted-foreground">{t("shopId")}:</span>{" "}
                <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                  {session.user.shopId}
                </code>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ms-1 h-7 px-2"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        String(session.user.shopId),
                      );
                      toast.success(t("shopIdCopied"));
                    } catch {
                      toast.error(t("copyFailed"));
                    }
                  }}
                >
                  {t("copy")}
                </Button>
              </p>
            ) : null}
            <p>
              <span className="text-muted-foreground">{t("owner")}:</span>{" "}
              {session?.user?.name}
            </p>
            <p>
              <span className="text-muted-foreground">{t("phone")}:</span>{" "}
              {session?.user?.phone}
            </p>
            <p>
              <span className="text-muted-foreground">{t("access")}:</span>{" "}
              {session?.user?.accessStatus}
            </p>
            <p>
              <span className="text-muted-foreground">{t("accessEnds")}:</span>{" "}
              {session?.user?.accessEndDate
                ? formatDateTime(session.user.accessEndDate)
                : "-"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("changePassword")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-muted-foreground">
              {t("changePasswordHint")}
            </p>
            <form onSubmit={handleChangePassword} className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="newPassword">{t("newPassword")}</Label>
                <div className="relative">
                  <Input
                    id="newPassword"
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    autoComplete="new-password"
                    className="pe-10"
                    required
                    minLength={4}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
                    aria-label={
                      showPassword ? t("hidePassword") : t("showPassword")
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">{t("confirmPassword")}</Label>
                <Input
                  id="confirmPassword"
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  minLength={4}
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                {saving ? t("saving") : t("updatePassword")}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
