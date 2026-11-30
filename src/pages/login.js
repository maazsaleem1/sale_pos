import { useState } from "react";
import { signIn, getSession } from "next-auth/react";
import { useRouter } from "next/router";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export default function LoginPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await signIn("credentials", {
      phone,
      password,
      redirect: false,
    });
    setLoading(false);
    if (result?.error) {
      setError(result.error);
      return;
    }
    const session = await getSession();
    if (session?.user?.role === "SUPER_ADMIN") {
      router.replace("/admin/dashboard");
    } else {
      router.replace("/dashboard");
    }
  }

  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-[#0f172a] lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(16,185,129,0.25),_transparent_55%)]" />
        <div className="relative">
          <p className="text-sm font-semibold tracking-wide text-emerald-400">
            {t("loginBrand")}
          </p>
          <h1 className="mt-6 max-w-md text-4xl font-semibold tracking-tight text-white">
            {t("loginHeadline")}
          </h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-300">
            {t("loginSub")}
          </p>
        </div>
        <p className="relative text-xs text-slate-500">{t("loginFooter")}</p>
      </div>

      <div className="flex items-center justify-center bg-muted/40 px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center justify-end gap-2">
            <LanguageSwitcher />
            <ThemeSwitcher />
          </div>
          <div className="mb-8 lg:hidden">
            <p className="text-sm font-semibold text-emerald-600">
              {t("loginBrand")}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
              {t("signIn")}
            </h1>
          </div>
          <div className="mb-6 hidden lg:block">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {t("welcomeBack")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{t("signInSubtitle")}</p>
          </div>
          <form
            onSubmit={onSubmit}
            className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm"
          >
            {error || router.query.error ? (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {error || t("accountBlocked")}
              </p>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="phone">{t("phone")}</Label>
              <Input
                id="phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="03001234567"
                autoComplete="username"
                className="h-10"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">{t("password")}</Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  className="h-10 pe-10"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? t("hidePassword") : t("showPassword")}
                >
                  {showPassword ? (
                    <EyeOff className="size-4" />
                  ) : (
                    <Eye className="size-4" />
                  )}
                </button>
              </div>
            </div>
            <Button
              type="submit"
              className="h-10 w-full bg-emerald-600 text-white hover:bg-emerald-500"
              disabled={loading}
            >
              {loading ? t("signingIn") : t("signIn")}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export async function getServerSideProps(ctx) {
  const { getServerSession } = await import("next-auth/next");
  const { authOptions } = await import("@/lib/auth");
  const session = await getServerSession(ctx.req, ctx.res, authOptions);
  if (session?.user) {
    const dest =
      session.user.role === "SUPER_ADMIN" ? "/admin/dashboard" : "/dashboard";
    return { redirect: { destination: dest, permanent: false } };
  }
  return { props: {} };
}
