import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

export function ThemeSwitcher({ className = "", showLabels = false }) {
  const { theme, setTheme } = useTheme();
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) {
    if (showLabels) {
      return (
        <div className={cn("grid grid-cols-2 gap-2", className)}>
          <Button type="button" variant="outline" disabled>
            {t("lightMode")}
          </Button>
          <Button type="button" variant="outline" disabled>
            {t("darkMode")}
          </Button>
        </div>
      );
    }
    return (
      <Button
        type="button"
        variant="outline"
        size="icon-sm"
        className={className}
        aria-label={t("theme")}
        disabled
      >
        <Sun className="size-4" />
      </Button>
    );
  }

  const isDark = theme === "dark";

  if (showLabels) {
    return (
      <div className={cn("grid grid-cols-2 gap-2", className)}>
        <Button
          type="button"
          variant={!isDark ? "default" : "outline"}
          onClick={() => setTheme("light")}
          aria-pressed={!isDark}
        >
          <Sun className="size-4" />
          {t("lightMode")}
        </Button>
        <Button
          type="button"
          variant={isDark ? "default" : "outline"}
          onClick={() => setTheme("dark")}
          aria-pressed={isDark}
        >
          <Moon className="size-4" />
          {t("darkMode")}
        </Button>
      </div>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon-sm"
      className={className}
      aria-label={isDark ? t("lightMode") : t("darkMode")}
      title={isDark ? t("lightMode") : t("darkMode")}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  );
}
