import mongoose from "mongoose";
import Sale from "@/models/Sale";
import SaleItem from "@/models/SaleItem";
import SalePayment from "@/models/SalePayment";
import Product from "@/models/Product";
import ProductVariant from "@/models/ProductVariant";
import Expense from "@/models/Expense";

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function monthBounds(year, month) {
  // month: 1-12
  const start = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, month, 0, 23, 59, 59, 999);
  const dayStart = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = end.getDate();
  const dayEnd = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  return { start, end, dayStart, dayEnd };
}

async function saleCostsBySaleId(shopOid, saleIds) {
  if (!saleIds.length) return {};
  const rows = await SaleItem.aggregate([
    {
      $match: {
        shopId: shopOid,
        saleId: { $in: saleIds },
      },
    },
    {
      $group: {
        _id: "$saleId",
        qty: { $sum: "$quantity" },
        cost: {
          $sum: {
            $multiply: ["$quantity", { $ifNull: ["$purchaseUnitPrice", 0] }],
          },
        },
        revenue: { $sum: "$lineTotal" },
      },
    },
  ]);
  return Object.fromEntries(rows.map((r) => [String(r._id), r]));
}

/**
 * Cash-matched month closing P&L
 */
export async function getMonthClosing(shopId, year, month) {
  const shopOid = new mongoose.Types.ObjectId(String(shopId));
  const { start, end, dayStart, dayEnd } = monthBounds(year, month);

  // --- Sales created this month ---
  const monthSales = await Sale.find({
    shopId,
    createdAt: { $gte: start, $lte: end },
  })
    .sort({ createdAt: -1 })
    .lean();
  const monthSaleIds = monthSales.map((s) => s._id);
  const costMap = await saleCostsBySaleId(shopOid, monthSaleIds);

  const monthCreditPays = monthSaleIds.length
    ? await SalePayment.find({
        shopId,
        saleId: { $in: monthSaleIds },
        createdAt: { $gte: start, $lte: end },
      }).lean()
    : [];
  const creditPayBySale = {};
  for (const p of monthCreditPays) {
    const key = String(p.saleId);
    creditPayBySale[key] = (creditPayBySale[key] || 0) + Number(p.amount || 0);
  }

  let soldPcs = 0;
  let billTotal = 0;
  let soldCostTotal = 0;
  let thisMonthPaid = 0;
  let dueOnMonthSales = 0;
  let unpaidSoldCost = 0;
  let paidGoodsCost = 0;

  const salesDetail = [];

  for (const sale of monthSales) {
    const total = Number(sale.total || 0);
    const amountPaid = Number(sale.amountPaid || 0);
    const costs = costMap[String(sale._id)] || { qty: 0, cost: 0 };
    const cost = Number(costs.cost || 0);
    const qty = costs.qty || 0;
    soldPcs += qty;
    billTotal += total;
    soldCostTotal += cost;

    const due = Math.max(0, total - amountPaid);
    dueOnMonthSales += due;

    // Cash collected this month on this month's sales
    let collectedThisMonth = 0;
    if (sale.paymentMethod !== "CREDIT") {
      collectedThisMonth = amountPaid || total;
    } else {
      collectedThisMonth = creditPayBySale[String(sale._id)] || 0;
    }
    thisMonthPaid += collectedThisMonth;

    if (total > 0) {
      const paidRatio = Math.min(1, collectedThisMonth / total);
      const unpaidRatio = Math.min(1, due / total);
      paidGoodsCost += cost * paidRatio;
      unpaidSoldCost += cost * unpaidRatio;
    }

    salesDetail.push({
      id: String(sale._id),
      invoiceNo: sale.invoiceNo,
      date: sale.createdAt,
      customerName: sale.customerName || "",
      customerPhone: sale.customerPhone || "",
      paymentMethod: sale.paymentMethod,
      paymentStatus: sale.paymentStatus,
      qty,
      bill: round2(total),
      cost: round2(cost),
      paid: round2(collectedThisMonth),
      due: round2(due),
      amountPaid: round2(amountPaid),
    });
  }

  // --- Products sold this month ---
  const soldProducts = monthSaleIds.length
    ? await SaleItem.aggregate([
        { $match: { shopId: shopOid, saleId: { $in: monthSaleIds } } },
        {
          $group: {
            _id: "$productId",
            productName: {
              $first: "$productSnapshot.productName",
            },
            articleNo: { $first: "$productSnapshot.articleNo" },
            qty: { $sum: "$quantity" },
            bill: { $sum: "$lineTotal" },
            cost: {
              $sum: {
                $multiply: [
                  "$quantity",
                  { $ifNull: ["$purchaseUnitPrice", 0] },
                ],
              },
            },
          },
        },
        {
          $addFields: {
            profit: { $subtract: ["$bill", "$cost"] },
          },
        },
        { $sort: { qty: -1 } },
      ])
    : [];

  const soldProductsDetail = soldProducts.map((r) => ({
    productId: r._id ? String(r._id) : null,
    productName: r.productName || "—",
    articleNo: r.articleNo || "",
    qty: r.qty || 0,
    bill: round2(r.bill),
    cost: round2(r.cost),
    profit: round2(r.profit),
  }));

  // --- Recovery: payments this month on older sales ---
  const recoveryPays = await SalePayment.aggregate([
    {
      $match: {
        shopId: shopOid,
        createdAt: { $gte: start, $lte: end },
      },
    },
    {
      $lookup: {
        from: "sales",
        localField: "saleId",
        foreignField: "_id",
        as: "sale",
      },
    },
    { $unwind: "$sale" },
    {
      $match: {
        "sale.createdAt": { $lt: start },
      },
    },
    { $sort: { createdAt: -1 } },
  ]);

  const recoverySaleIds = [
    ...new Set(recoveryPays.map((p) => String(p.saleId))),
  ].map((id) => new mongoose.Types.ObjectId(id));
  const recoveryCostMap = await saleCostsBySaleId(shopOid, recoverySaleIds);

  let recoveryCash = 0;
  let recoveryCost = 0;
  let recoveryProfit = 0;
  const recoveryDetail = [];

  for (const pay of recoveryPays) {
    const amount = Number(pay.amount || 0);
    recoveryCash += amount;
    const sale = pay.sale;
    const total = Number(sale.total || 0) || 1;
    const costs = recoveryCostMap[String(pay.saleId)] || { cost: 0 };
    let cost = Number(costs.cost || 0);
    let costShare = 0;
    let profitShare = 0;
    if (cost > 0 && total > 0) {
      costShare = amount * (cost / total);
      profitShare = amount - costShare;
      recoveryCost += costShare;
      recoveryProfit += profitShare;
    } else {
      costShare = amount;
      recoveryCost += amount;
    }

    recoveryDetail.push({
      id: String(pay._id),
      date: pay.createdAt,
      amount: round2(amount),
      cost: round2(costShare),
      profit: round2(profitShare),
      invoiceNo: sale.invoiceNo,
      saleDate: sale.createdAt,
      customerName: sale.customerName || "",
      customerPhone: sale.customerPhone || "",
    });
  }

  // --- Stock snapshot (current = carry to next month) ---
  const products = await Product.find({ shopId })
    .select("_id productName articleNo")
    .lean();
  const productIds = products.map((p) => p._id);
  const productNameMap = Object.fromEntries(
    products.map((p) => [
      String(p._id),
      { productName: p.productName, articleNo: p.articleNo || "" },
    ]),
  );

  const variants = productIds.length
    ? await ProductVariant.find({
        shopId,
        isActive: true,
        productId: { $in: productIds },
      })
        .select("productId stockQuantity purchasePrice color size")
        .lean()
    : [];

  const stockByProduct = {};
  let stockQty = 0;
  let stockValue = 0;
  for (const v of variants) {
    const qty = v.stockQuantity || 0;
    const value = qty * Number(v.purchasePrice || 0);
    stockQty += qty;
    stockValue += value;
    const key = String(v.productId);
    if (!stockByProduct[key]) {
      const meta = productNameMap[key] || {};
      stockByProduct[key] = {
        productId: key,
        productName: meta.productName || "—",
        articleNo: meta.articleNo || "",
        qty: 0,
        value: 0,
        variants: 0,
      };
    }
    stockByProduct[key].qty += qty;
    stockByProduct[key].value += value;
    stockByProduct[key].variants += 1;
  }

  const stockDetail = Object.values(stockByProduct)
    .map((r) => ({
      ...r,
      value: round2(r.value),
    }))
    .filter((r) => r.qty > 0)
    .sort((a, b) => b.value - a.value);

  // --- Expenses in month (by expenseDay) ---
  const expensesList = await Expense.find({
    shopId: shopOid,
    expenseDay: { $gte: dayStart, $lte: dayEnd },
  })
    .sort({ expenseDay: -1, createdAt: -1 })
    .select("expenseDay category title amount note")
    .lean();

  const expensesTotal = expensesList.reduce(
    (s, e) => s + Number(e.amount || 0),
    0,
  );
  const expensesCount = expensesList.length;
  const expensesDetail = expensesList.map((e) => ({
    id: String(e._id),
    day: e.expenseDay,
    category: e.category,
    title: e.title,
    amount: round2(e.amount),
    note: e.note || "",
  }));

  const tradingProfit = thisMonthPaid - paidGoodsCost;
  const netProfit = tradingProfit + recoveryProfit - expensesTotal;

  return {
    year,
    month,
    range: {
      start: start.toISOString(),
      end: end.toISOString(),
      dayStart,
      dayEnd,
    },
    sold: {
      pcs: soldPcs,
      bill: round2(billTotal),
      cost: round2(soldCostTotal),
      salesCount: monthSales.length,
    },
    paid: {
      amount: round2(thisMonthPaid),
      due: round2(dueOnMonthSales),
      salesCount: monthSales.length,
      paidGoodsCost: round2(paidGoodsCost),
    },
    recovery: {
      cash: round2(recoveryCash),
      cost: round2(recoveryCost),
      profit: round2(recoveryProfit),
      paymentsCount: recoveryPays.length,
    },
    stock: {
      qty: stockQty,
      value: round2(stockValue),
    },
    expenses: {
      total: round2(expensesTotal),
      count: expensesCount,
    },
    pnl: {
      tradingProfit: round2(tradingProfit),
      recoveryProfit: round2(recoveryProfit),
      expenses: round2(expensesTotal),
      netProfit: round2(netProfit),
      unpaidSoldCost: round2(unpaidSoldCost),
    },
    details: {
      soldProducts: soldProductsDetail,
      sales: salesDetail,
      recovery: recoveryDetail,
      stock: stockDetail,
      expenses: expensesDetail,
    },
  };
}
