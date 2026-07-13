import { Languages } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function LanguageSwitcher({ className = "" }) {
  const { locale, setLocale, locales, t } = useLanguage();
  const current = locales.find((l) => l.code === locale) || locales[0];

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      <Languages className="size-4 shrink-0 text-muted-foreground" />
      <Select value={locale} onValueChange={setLocale}>
        <SelectTrigger className="h-8 w-[140px]">
          <SelectValue>
            {current.nativeLabel}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {locales.map((l) => (
            <SelectItem key={l.code} value={l.code}>
              {l.nativeLabel} ({l.label})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <span className="sr-only">{t("language")}</span>
    </div>
  );
}
