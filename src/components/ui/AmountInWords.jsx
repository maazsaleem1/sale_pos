import { amountToWords } from "@/lib/amount-words";
import { cn } from "@/lib/utils";

/** Live amount-in-words under money inputs. */
export function AmountInWords({ value, className }) {
  const words = amountToWords(value);
  if (!words) return null;
  return (
    <p
      className={cn(
        "text-[11px] leading-snug text-muted-foreground",
        className,
      )}
      dir="ltr"
    >
      {words}
    </p>
  );
}
