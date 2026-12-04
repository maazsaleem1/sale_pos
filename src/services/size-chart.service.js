import mongoose from "mongoose";
import SizeChart from "@/models/SizeChart";
import Product from "@/models/Product";

function normalizeColumns(columns) {
  const cols = (Array.isArray(columns) ? columns : [])
    .map((c) => String(c || "").trim())
    .filter(Boolean)
    .slice(0, 12);
  if (!cols.length) return ["Size"];
  if (cols[0].toLowerCase() !== "size") {
    return ["Size", ...cols.filter((c) => c.toLowerCase() !== "size")];
  }
  return cols;
}

function normalizeRows(rows, columns) {
  const cols = normalizeColumns(columns);
  return (Array.isArray(rows) ? rows : [])
    .slice(0, 40)
    .map((row) => {
      const out = {};
      for (const col of cols) {
        out[col] = row?.[col] != null ? String(row[col]).trim() : "";
      }
      return out;
    })
    .filter((row) => cols.some((c) => row[c]));
}

export function mapSizeChartPublic(chart) {
  if (!chart) return null;
  const columns = normalizeColumns(chart.columns);
  const rows = normalizeRows(chart.rows, columns);
  return {
    id: String(chart._id),
    name: chart.name,
    categoryLabel: chart.categoryLabel || null,
    unit: chart.unit || "inches",
    columns,
    rows,
  };
}

export async function listSizeCharts(shopId) {
  const charts = await SizeChart.find({ shopId })
    .sort({ updatedAt: -1 })
    .lean();
  return charts.map((c) => ({
    ...c,
    id: String(c._id),
  }));
}

export async function getSizeChart(shopId, id) {
  if (!mongoose.Types.ObjectId.isValid(String(id))) return null;
  const chart = await SizeChart.findOne({ _id: id, shopId }).lean();
  if (!chart) return null;
  return { ...chart, id: String(chart._id) };
}

export async function createSizeChart(shopId, data) {
  const name = String(data.name || "").trim();
  if (!name) throw new Error("Chart name is required");
  const columns = normalizeColumns(data.columns);
  const rows = normalizeRows(data.rows, columns);
  if (!rows.length) throw new Error("Add at least one size row");

  const chart = await SizeChart.create({
    shopId,
    name,
    categoryLabel: String(data.categoryLabel || "").trim(),
    unit: data.unit === "cm" ? "cm" : "inches",
    columns,
    rows,
    isActive: data.isActive !== false,
  });
  return chart.toObject();
}

export async function updateSizeChart(shopId, data) {
  const chart = await SizeChart.findOne({ _id: data.id, shopId });
  if (!chart) throw new Error("Size chart not found");

  if (data.name != null) {
    const name = String(data.name).trim();
    if (!name) throw new Error("Chart name is required");
    chart.name = name;
  }
  if (data.categoryLabel !== undefined) {
    chart.categoryLabel = String(data.categoryLabel || "").trim();
  }
  if (data.unit !== undefined) {
    chart.unit = data.unit === "cm" ? "cm" : "inches";
  }
  if (data.columns !== undefined || data.rows !== undefined) {
    const columns = normalizeColumns(
      data.columns !== undefined ? data.columns : chart.columns,
    );
    const rows = normalizeRows(
      data.rows !== undefined ? data.rows : chart.rows,
      columns,
    );
    if (!rows.length) throw new Error("Add at least one size row");
    chart.columns = columns;
    chart.rows = rows;
  }
  if (data.isActive !== undefined) chart.isActive = !!data.isActive;

  await chart.save();
  return chart.toObject();
}

export async function deleteSizeChart(shopId, id) {
  const inUse = await Product.countDocuments({ shopId, sizeChartId: id });
  if (inUse > 0) {
    throw new Error(
      `Cannot delete: ${inUse} product(s) still use this size chart`,
    );
  }
  const result = await SizeChart.deleteOne({ _id: id, shopId });
  if (!result.deletedCount) throw new Error("Size chart not found");
  return { ok: true };
}
