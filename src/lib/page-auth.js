import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import Shop from "@/models/Shop";
import { isShopAccessActive } from "@/lib/permissions";

export async function requirePageSession(context, { roles } = {}) {
  const session = await getServerSession(
    context.req,
    context.res,
    authOptions
  );

  if (!session?.user) {
    return {
      redirect: { destination: "/login", permanent: false },
    };
  }

  if (session.user.status === "BLOCKED") {
    return {
      redirect: { destination: "/login?error=blocked", permanent: false },
    };
  }

  if (roles && !roles.includes(session.user.role)) {
    const dest =
      session.user.role === "SUPER_ADMIN" ? "/admin/dashboard" : "/dashboard";
    return { redirect: { destination: dest, permanent: false } };
  }

  let shopAccessOk = true;
  if (session.user.role === "SHOP_OWNER") {
    await connectDB();
    const shop = await Shop.findById(session.user.shopId).lean();
    shopAccessOk = isShopAccessActive(shop);
  }

  return {
    props: {
      session: JSON.parse(JSON.stringify(session)),
      shopAccessOk,
    },
  };
}
