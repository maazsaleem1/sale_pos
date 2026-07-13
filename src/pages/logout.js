import { signOut } from "next-auth/react";
import { useEffect } from "react";

export default function LogoutPage() {
  useEffect(() => {
    signOut({ callbackUrl: "/login" });
  }, []);
  return (
    <div className="flex min-h-[100dvh] items-center justify-center text-sm text-muted-foreground">
      Signing out...
    </div>
  );
}
