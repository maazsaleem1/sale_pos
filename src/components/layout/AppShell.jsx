import Link from "next/link";
import { useRouter } from "next/router";
import { signOut, useSession } from "next-auth/react";
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  Warehouse,
  Tags,
  FolderTree,
  Receipt,
  Wallet,
  BarChart3,
  Settings,
  Store,
  Building2,
  CreditCard,
  Shield,
  PlusCircle,
  LogOut,
  Truck,
  PackageSearch,
  Star,
  Menu,
  Ruler,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LanguageSwitcher } from "@/components/i18n/LanguageSwitcher";
import { ThemeSwitcher } from "@/components/theme/ThemeSwitcher";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";

const shopLinkDefs = [
  { href: "/dashboard", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/pos", labelKey: "pos", icon: ShoppingCart },
  { href: "/products", labelKey: "products", icon: Package },
  { href: "/inventory", labelKey: "inventory", icon: Warehouse },
  { href: "/brands", labelKey: "brands", icon: Tags },
  { href: "/categories", labelKey: "categories", icon: FolderTree },
  { href: "/website-menu", labelKey: "websiteMenu", icon: Menu },
  { href: "/size-charts", labelKey: "sizeCharts", icon: Ruler },
  { href: "/suppliers", labelKey: "suppliers", icon: Truck },
  { href: "/online-orders", labelKey: "onlineOrders", icon: PackageSearch },
  { href: "/reviews", labelKey: "reviews", icon: Star },
  { href: "/sales", labelKey: "sales", icon: Receipt },
  { href: "/expenses", labelKey: "expenses", icon: Wallet },
  { href: "/reports", labelKey: "reports", icon: BarChart3 },
  { href: "/settings", labelKey: "settings", icon: Settings },
];

const adminLinkDefs = [
  { href: "/admin/dashboard", labelKey: "dashboard", icon: LayoutDashboard },
  { href: "/admin/shops", labelKey: "shops", icon: Store },
  { href: "/admin/shops/create", labelKey: "createShop", icon: PlusCircle },
  { href: "/admin/payments", labelKey: "payments", icon: CreditCard },
  { href: "/admin/access-control", labelKey: "accessControl", icon: Shield },
];

function isActivePath(pathname, href) {
  if (pathname === href) return true;
  if (href === "/admin/shops") {
    return (
      pathname.startsWith("/admin/shops/") && !pathname.includes("/create")
    );
  }
  if (href === "/products") {
    return pathname === "/products" || pathname.startsWith("/products/");
  }
  if (href === "/inventory") {
    return pathname === "/inventory" || pathname.startsWith("/inventory/");
  }
  if (href === "/sales") {
    return pathname === "/sales" || pathname.startsWith("/sales/");
  }
  if (href === "/expenses") {
    return pathname === "/expenses";
  }
  if (href === "/suppliers") {
    return pathname === "/suppliers" || pathname.startsWith("/suppliers/");
  }
  if (href === "/online-orders") {
    return pathname === "/online-orders";
  }
  if (href === "/reviews") {
    return pathname === "/reviews";
  }
  return false;
}

export function AppShell({ variant = "shop", children, title, actions }) {
  const router = useRouter();
  const { data: session } = useSession();
  const { t, dir } = useLanguage();
  const sidebarSide = dir === "rtl" ? "right" : "left";
  const links = variant === "admin" ? adminLinkDefs : shopLinkDefs;
  const brand =
    variant === "admin"
      ? t("adminBrand")
      : session?.user?.shopName || t("shopFallback");

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen>
        <Sidebar
          collapsible="icon"
          variant="sidebar"
          side={sidebarSide}
          dir={dir}
          className="print:hidden"
        >
          <SidebarHeader className="border-b border-sidebar-border">
            <div className="flex items-center gap-2 px-1 py-1.5">
              <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500 text-xs font-bold text-white">
                {variant === "admin" ? (
                  <Building2 className="size-4" />
                ) : (
                  brand.slice(0, 1).toUpperCase()
                )}
              </div>
              <div className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
                <p className="truncate text-start text-sm font-semibold tracking-tight">
                  {brand}
                </p>
                <p className="truncate text-start text-xs text-sidebar-foreground/60">
                  {session?.user?.name || "User"}
                </p>
              </div>
            </div>
          </SidebarHeader>

          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupLabel>
                {variant === "admin" ? t("administration") : t("operations")}
              </SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {links.map((link) => {
                    const Icon = link.icon;
                    const active = isActivePath(router.pathname, link.href);
                    const label = t(link.labelKey);
                    return (
                      <SidebarMenuItem key={link.href}>
                        <SidebarMenuButton
                          render={<Link href={link.href} />}
                          isActive={active}
                          tooltip={label}
                          className={cn(
                            active &&
                              "bg-emerald-600 text-white hover:bg-emerald-600 hover:text-white data-active:bg-emerald-600 data-active:text-white",
                          )}
                        >
                          <Icon />
                          <span>{label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>

          <SidebarFooter className="border-t border-sidebar-border">
            <div className="flex items-center gap-2 px-1 pb-2 group-data-[collapsible=icon]:hidden">
              <LanguageSwitcher className="flex-1" />
              <ThemeSwitcher />
            </div>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  tooltip={t("logout")}
                  onClick={() => signOut({ callbackUrl: "/login" })}
                >
                  <LogOut />
                  <span>{t("logout")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarFooter>
          <SidebarRail />
        </Sidebar>

        <SidebarInset className="bg-muted/40 print:bg-white print:m-0 print:p-0 print:shadow-none">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur print:hidden md:px-6">
            <SidebarTrigger className="-ms-1" />
            <Separator orientation="vertical" className="me-1 h-5" />
            <div className="min-w-0 flex-1 text-start">
              <h1 className="truncate text-base font-semibold tracking-tight text-foreground">
                {title}
              </h1>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {variant === "admin" ? t("adminSubtitle") : t("shopSubtitle")}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden items-center gap-2 md:flex">
                <LanguageSwitcher />
                <ThemeSwitcher />
              </div>
              <div className="md:hidden">
                <ThemeSwitcher />
              </div>
              {actions}
              <div className="hidden items-center gap-2 rounded-full border border-border bg-muted px-3 py-1.5 text-xs text-muted-foreground lg:flex">
                <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span dir="ltr">{session?.user?.phone || t("signedIn")}</span>
              </div>
            </div>
          </header>
          <div className="flex-1 px-4 py-5 md:px-6 md:py-6 print:p-0">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export function AccessBlocked() {
  const { t } = useLanguage();
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-muted/40 p-6">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
          <Shield className="size-5" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("accessDisabledTitle")}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {t("accessDisabledBody")}
        </p>
        <Button
          className="mt-6"
          onClick={() => signOut({ callbackUrl: "/login" })}
        >
          {t("backToLogin")}
        </Button>
      </div>
    </div>
  );
}

export function formatPKR(n) {
  return `Rs. ${Number(n || 0).toLocaleString("en-PK")}`;
}

/** Date + time in 12-hour AM/PM, e.g. 01/12/2026, 4:44:56 PM */
export function formatDateTime(value) {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-PK", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });
}

/** Date only, e.g. 01/12/2026 */
export function formatDate(value) {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-PK", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function PageCard({ children, className }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm",
        className,
      )}
    >
      {children}
    </div>
  );
}
