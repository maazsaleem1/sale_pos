import { connectDB } from "@/lib/db";
import { requireShopOwner, jsonError, parseBody } from "@/lib/permissions";
import { supplierSchema, addSupplierPaymentSchema } from "@/schemas";
import {
  listSuppliers,
  createSupplier,
  updateSupplier,
  deleteSupplier,
  getSupplierDetail,
  addSupplierPayment,
} from "@/services/supplier.service";

export default async function handler(req, res) {
  await connectDB();
  const auth = await requireShopOwner(req, res);
  if (auth.error) {
    return jsonError(res, auth.error.status, auth.error.message, {
      code: auth.error.code,
    });
  }
  const shopId = auth.session.user.shopId;
  const userId = auth.session.user.id;

  if (req.method === "GET") {
    if (req.query.id) {
      const data = await getSupplierDetail(shopId, req.query.id);
      if (!data) return jsonError(res, 404, "Supplier not found");
      return res.json(data);
    }
    const suppliers = await listSuppliers(shopId);
    return res.json({ suppliers });
  }

  if (req.method === "POST") {
    const body = parseBody(req);
    if (body.action === "payment") {
      const parsed = addSupplierPaymentSchema.safeParse(body);
      if (!parsed.success) {
        return jsonError(
          res,
          400,
          parsed.error.issues[0]?.message || "Invalid",
        );
      }
      try {
        const result = await addSupplierPayment(shopId, userId, parsed.data);
        return res.json(result);
      } catch (err) {
        return jsonError(res, 400, err.message);
      }
    }

    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const supplier = await createSupplier(shopId, parsed.data);
      return res.status(201).json({ supplier });
    } catch (err) {
      if (err.code === 11000) {
        return jsonError(res, 400, "Supplier already exists");
      }
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "PATCH") {
    const body = parseBody(req);
    const id = body.id || req.query.id;
    if (!id) return jsonError(res, 400, "Supplier id required");
    const parsed = supplierSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(res, 400, parsed.error.issues[0]?.message || "Invalid");
    }
    try {
      const supplier = await updateSupplier(shopId, id, parsed.data);
      return res.json({ supplier });
    } catch (err) {
      if (err.code === 11000) {
        return jsonError(res, 400, "Supplier already exists");
      }
      return jsonError(res, 400, err.message);
    }
  }

  if (req.method === "DELETE") {
    const body = parseBody(req) || {};
    const id = body.id || req.query.id;
    if (!id) return jsonError(res, 400, "Supplier id required");
    try {
      await deleteSupplier(shopId, id);
      return res.json({ ok: true });
    } catch (err) {
      return jsonError(res, 400, err.message);
    }
  }

  return jsonError(res, 405, "Method not allowed");
}
