import bcrypt from "bcryptjs";
import Shop from "@/models/Shop";
import User from "@/models/User";
import ShopPayment from "@/models/ShopPayment";
import { isShopAccessActive } from "@/lib/permissions";

export async function createShopWithOwner(data) {
  const existingUser = await User.findOne({ phone: data.phone });
  if (existingUser) {
    throw new Error("A user with this phone already exists");
  }

  const passwordHash = await bcrypt.hash(data.ownerPassword, 10);
  const owner = await User.create({
    name: data.ownerName,
    phone: data.phone,
    passwordHash,
    role: "SHOP_OWNER",
    status: "ACTIVE",
  });

  try {
    const shop = await Shop.create({
      ownerUserId: owner._id,
      shopName: data.shopName,
      ownerName: data.ownerName,
      phone: data.phone,
      marketName: data.marketName,
      address: data.address || "",
      monthlyFee: data.monthlyFee ?? 5000,
      accessStatus: data.accessStatus || "BLOCKED",
      accessStartDate: new Date(data.accessStartDate),
      accessEndDate: new Date(data.accessEndDate),
    });

    owner.shopId = shop._id;
    await owner.save();
    return { shop, owner };
  } catch (err) {
    await User.deleteOne({ _id: owner._id });
    throw err;
  }
}

export async function updateShop(shopId, data) {
  const shop = await Shop.findById(shopId);
  if (!shop) throw new Error("Shop not found");

  const fields = [
    "shopName",
    "ownerName",
    "phone",
    "marketName",
    "address",
    "monthlyFee",
    "accessStatus",
  ];
  for (const key of fields) {
    if (data[key] !== undefined) shop[key] = data[key];
  }
  if (data.accessStartDate) shop.accessStartDate = new Date(data.accessStartDate);
  if (data.accessEndDate) shop.accessEndDate = new Date(data.accessEndDate);
  await shop.save();

  if (data.phone || data.ownerName) {
    await User.findByIdAndUpdate(shop.ownerUserId, {
      ...(data.phone ? { phone: data.phone } : {}),
      ...(data.ownerName ? { name: data.ownerName } : {}),
    });
  }

  return shop;
}

export async function setShopAccess(shopId, accessStatus, dates = {}) {
  const shop = await Shop.findById(shopId);
  if (!shop) throw new Error("Shop not found");
  shop.accessStatus = accessStatus;
  if (dates.accessStartDate) shop.accessStartDate = new Date(dates.accessStartDate);
  if (dates.accessEndDate) shop.accessEndDate = new Date(dates.accessEndDate);
  await shop.save();
  return shop;
}

export async function recordPayment(data, receivedByUserId) {
  const shop = await Shop.findById(data.shopId);
  if (!shop) throw new Error("Shop not found");

  const payment = await ShopPayment.create({
    shopId: data.shopId,
    amount: data.amount,
    paymentMonth: data.paymentMonth,
    paymentDate: data.paymentDate ? new Date(data.paymentDate) : new Date(),
    paymentMethod: data.paymentMethod,
    note: data.note || "",
    receivedByUserId,
  });

  if (data.activateAccess !== false) {
    const days = data.extendAccessDays || 30;
    const start = new Date();
    const end = new Date(start);
    end.setDate(end.getDate() + days);
    shop.accessStatus = "ACTIVE";
    shop.accessStartDate = start;
    shop.accessEndDate = end;
    await shop.save();
  }

  return { payment, shop };
}

export async function getAdminDashboardStats() {
  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const shops = await Shop.find().sort({ createdAt: -1 }).lean();
  const totalShops = shops.length;
  const activeShops = shops.filter((s) => isShopAccessActive(s)).length;
  const blockedShops = totalShops - activeShops;
  const monthlyExpected = shops.reduce((sum, s) => sum + (s.monthlyFee || 0), 0);

  const paymentsThisMonth = await ShopPayment.find({
    paymentMonth: monthKey,
  }).lean();
  const paymentsReceived = paymentsThisMonth.reduce(
    (sum, p) => sum + p.amount,
    0
  );
  const paidShopIds = new Set(paymentsThisMonth.map((p) => String(p.shopId)));
  const unpaidShops = shops.filter((s) => !paidShopIds.has(String(s._id)));

  return {
    totalShops,
    activeShops,
    blockedShops,
    monthlyExpected,
    paymentsReceived,
    unpaidCount: unpaidShops.length,
    unpaidShops: unpaidShops.slice(0, 10),
    recentShops: shops.slice(0, 8),
    paymentMonth: monthKey,
  };
}
