import { useSession } from "next-auth/react";
import { AppShell, AccessBlocked } from "@/components/layout/AppShell";
import { requirePageSession } from "@/lib/page-auth";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage({ shopAccessOk }) {
  const { data: session } = useSession();
  const { t } = useLanguage();

  if (!shopAccessOk) return <AccessBlocked />;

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
                ? new Date(session.user.accessEndDate).toLocaleString()
                : "-"}
            </p>
            <p className="pt-2 text-muted-foreground">{t("settingsNote")}</p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export async function getServerSideProps(ctx) {
  return requirePageSession(ctx, { roles: ["SHOP_OWNER"] });
}
