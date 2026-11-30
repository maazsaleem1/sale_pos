import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import Shop from "@/models/Shop";

export async function getSession(req, res) {
  return getServerSession(req, res, authOptions);
}

export function isShopAccessActive(shop) {
  if (!shop) return false;
  if (shop.accessStatus !== "ACTIVE") return false;
  if (!shop.accessEndDate) return false;
  return new Date() <= new Date(shop.accessEndDate);
}

export async function requireAuth(req, res) {
  const session = await getSession(req, res);
  if (!session?.user?.id) {
    return { error: { status: 401, message: "Unauthorized" } };
  }
  if (session.user.status === "BLOCKED") {
    return { error: { status: 403, message: "Account is blocked" } };
  }
  return { session };
}

export async function requireSuperAdmin(req, res) {
  const result = await requireAuth(req, res);
  if (result.error) return result;
  if (result.session.user.role !== "SUPER_ADMIN") {
    return { error: { status: 403, message: "Super Admin only" } };
  }
  return result;
}

export async function requireShopOwner(req, res) {
  const result = await requireAuth(req, res);
  if (result.error) return result;
  const { session } = result;
  if (session.user.role !== "SHOP_OWNER") {
    return { error: { status: 403, message: "Shop Owner only" } };
  }
  if (!session.user.shopId) {
    return { error: { status: 403, message: "No shop assigned" } };
  }

  // Trust recent JWT access check (refreshed ~every 60s in auth.js).
  // Avoids an extra Shop.findById on every API call.
  if (session.user.shopAccessOk === true) {
    return { session };
  }
  if (session.user.shopAccessOk === false) {
    return {
      error: {
        status: 403,
        message:
          "Your POS access is currently disabled. Please contact admin.",
        code: "SHOP_ACCESS_DISABLED",
      },
    };
  }

  await connectDB();
  const shop = await Shop.findById(session.user.shopId)
    .select("accessStatus accessEndDate shopName")
    .lean();
  if (!shop) {
    return { error: { status: 403, message: "Shop not found" } };
  }
  if (!isShopAccessActive(shop)) {
    return {
      error: {
        status: 403,
        message:
          "Your POS access is currently disabled. Please contact admin.",
        code: "SHOP_ACCESS_DISABLED",
      },
    };
  }

  return { session, shop };
}

export function resolveShopId(session, clientShopId) {
  if (session.user.role === "SUPER_ADMIN") {
    return clientShopId || null;
  }
  return session.user.shopId;
}

export function jsonError(res, status, message, extra = {}) {
  return res.status(status).json({ error: message, ...extra });
}

export function parseBody(req) {
  return typeof req.body === "string" ? JSON.parse(req.body) : req.body;
}
