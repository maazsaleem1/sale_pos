import { z } from "zod";

export const loginSchema = z.object({
  phone: z.string().min(1, "Phone is required"),
  password: z.string().min(1, "Password is required"),
});

export const createShopSchema = z.object({
  shopName: z.string().min(1, "Shop name is required"),
  ownerName: z.string().min(1, "Owner name is required"),
  phone: z.string().min(1, "Owner phone is required"),
  marketName: z.string().min(1, "Market name is required"),
  address: z.string().optional(),
  monthlyFee: z.coerce.number().min(0).default(5000),
  accessStartDate: z.string().min(1),
  accessEndDate: z.string().min(1),
  ownerPassword: z.string().min(4, "Password must be at least 4 characters"),
  accessStatus: z.enum(["ACTIVE", "BLOCKED"]).default("BLOCKED"),
});

export const updateShopSchema = z.object({
  shopName: z.string().min(1).optional(),
  ownerName: z.string().min(1).optional(),
  phone: z.string().min(1).optional(),
  marketName: z.string().min(1).optional(),
  address: z.string().optional(),
  monthlyFee: z.coerce.number().min(0).optional(),
  accessStatus: z.enum(["ACTIVE", "BLOCKED"]).optional(),
  accessStartDate: z.string().optional(),
  accessEndDate: z.string().optional(),
});

export const paymentSchema = z.object({
  shopId: z.string().min(1),
  amount: z.coerce.number().positive(),
  paymentMonth: z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM"),
  paymentDate: z.string().optional(),
  paymentMethod: z.enum(["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER"]),
  note: z.string().optional(),
  extendAccessDays: z.coerce.number().int().positive().optional().default(30),
  activateAccess: z.boolean().optional().default(true),
});

export const brandSchema = z.object({
  name: z.string().min(1, "Brand name is required"),
});

export const categorySchema = z.object({
  name: z.string().min(1, "Category name is required"),
});

export const supplierSchema = z.object({
  name: z.string().min(1, "Supplier name is required"),
  phone: z.string().optional().nullable(),
  note: z.string().optional().nullable(),
});

export const addSupplierPaymentSchema = z.object({
  supplierId: z.string().min(1),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  paymentMethod: z.enum(["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER"]),
  note: z.string().optional().nullable(),
});

const sizeEnum = z.enum(["XS", "S", "M", "L", "XL", "XXL"]);

export const variantInputSchema = z.object({
  sku: z.string().optional().nullable(),
  barcode: z.string().optional().nullable(),
  color: z.string().optional().nullable(),
  size: sizeEnum.optional().nullable(),
  stockQuantity: z.coerce.number().min(0).default(0),
  purchasePrice: z.coerce.number().min(0),
  defaultSalePrice: z.coerce.number().min(0),
  isActive: z.boolean().optional().default(true),
});

export const productSchema = z.object({
  brandId: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  articleNo: z.string().optional().nullable(),
  productName: z.string().min(1, "Product name is required"),
  description: z.string().optional().nullable(),
  hasColor: z.boolean().default(false),
  hasSize: z.boolean().default(false),
  defaultPurchasePrice: z.coerce.number().min(0),
  defaultSalePrice: z.coerce.number().min(0),
  isActive: z.boolean().optional().default(true),
  showOnWebsite: z.boolean().optional().default(false),
  /** Preset (Tshirt, Pants, …) or custom name when admin chose Other */
  productType: z.string().trim().min(1).max(40).optional().nullable(),
  onlineSalePrice: z.coerce.number().min(0).optional().nullable(),
  images: z
    .array(z.string().trim().min(1))
    .max(4, "Maximum 4 images per product")
    .optional()
    .default([]),
  websiteSizes: z.array(z.string().trim().min(1)).max(20).optional().default([]),
  websiteColors: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        hex: z.string().trim().optional().default("#cccccc"),
        imageUrl: z.string().trim().min(1),
      }),
    )
    .max(8, "Maximum 8 website colours")
    .optional()
    .default([]),
  /** Cash paid to supplier for opening stock (rest = credit) */
  amountPaidNow: z.coerce.number().min(0).optional().nullable(),
  variants: z.array(variantInputSchema).min(1, "At least one variant required"),
});

export const stockInSchema = z
  .object({
    productVariantId: z.string().min(1),
    quantity: z.coerce.number().int().min(0).optional().default(0),
    /** add / remove stock, or setCost = rebuild remaining stock at one cost */
    action: z.enum(["add", "remove", "setCost"]).default("add"),
    /** Unit purchase cost for add/remove/setCost */
    purchasePrice: z.coerce.number().min(0).optional().nullable(),
    note: z.string().optional(),
    /** Optional supplier for stock-in credit tracking */
    supplierId: z.string().optional().nullable(),
    /** Cash paid to supplier now (rest stays as supplier credit) */
    amountPaidNow: z.coerce.number().min(0).optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.action === "setCost") {
      if (data.purchasePrice == null || data.purchasePrice === "") {
        ctx.addIssue({
          code: "custom",
          message: "Cost is required to set purchase price",
          path: ["purchasePrice"],
        });
      }
      return;
    }
    if (!data.quantity || data.quantity < 1) {
      ctx.addIssue({
        code: "custom",
        message: "Quantity must be at least 1",
        path: ["quantity"],
      });
    }
  });

export const updateProductSchema = z.object({
  id: z.string().min(1),
  brandId: z.string().optional().nullable(),
  categoryId: z.string().optional().nullable(),
  supplierId: z.string().optional().nullable(),
  articleNo: z.string().optional().nullable(),
  productName: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  defaultPurchasePrice: z.coerce.number().min(0).optional(),
  defaultSalePrice: z.coerce.number().min(0).optional(),
  isActive: z.boolean().optional(),
  showOnWebsite: z.boolean().optional(),
  /** Preset or custom type name (from Other) */
  productType: z.string().trim().min(1).max(40).optional().nullable(),
  onlineSalePrice: z.coerce.number().min(0).optional().nullable(),
  images: z
    .array(z.string().trim().min(1))
    .max(4, "Maximum 4 images per product")
    .optional(),
  websiteSizes: z.array(z.string().trim().min(1)).max(20).optional(),
  websiteColors: z
    .array(
      z.object({
        name: z.string().trim().min(1),
        hex: z.string().trim().optional().default("#cccccc"),
        imageUrl: z.string().trim().min(1),
      }),
    )
    .max(8, "Maximum 8 website colours")
    .optional(),
  hasColor: z.boolean().optional(),
  hasSize: z.boolean().optional(),
  removeVariantIds: z.array(z.string().min(1)).optional(),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        color: z.string().optional().nullable(),
        size: sizeEnum.optional().nullable(),
        stockQuantity: z.coerce.number().min(0).optional(),
        purchasePrice: z.coerce.number().min(0).optional(),
        defaultSalePrice: z.coerce.number().min(0).optional(),
        isActive: z.boolean().optional(),
      }),
    )
    .optional(),
});

export const expenseSchema = z.object({
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
  category: z.string().min(1, "Category is required"),
  title: z.string().min(1, "Title is required"),
  amount: z.coerce.number().min(0),
  note: z.string().optional().nullable(),
});

export const updateExpenseSchema = z.object({
  id: z.string().min(1),
  expenseDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  category: z.string().min(1).optional(),
  title: z.string().min(1).optional(),
  amount: z.coerce.number().min(0).optional(),
  note: z.string().optional().nullable(),
});

export const expenseCategorySchema = z.object({
  name: z.string().min(1, "Category name is required"),
});

export const saleItemSchema = z.object({
  productVariantId: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  finalUnitPrice: z.number().min(0, "Sale price must be 0 or more"),
});

export const createSaleSchema = z.object({
  items: z.array(saleItemSchema).min(1),
  discountAmount: z.coerce.number().min(0).default(0),
  paymentMethod: z.enum([
    "CASH",
    "JAZZCASH",
    "EASYPAISA",
    "BANK_TRANSFER",
    "CREDIT",
  ]),
  customerName: z.string().optional().nullable(),
  customerPhone: z.string().optional().nullable(),
  customerEmail: z
    .union([z.string().email("Invalid email"), z.literal(""), z.null()])
    .optional(),
  /** Optional first installment when selling on credit */
  amountPaidNow: z.coerce.number().min(0).optional().default(0),
});

export const addSalePaymentSchema = z.object({
  id: z.string().min(1),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  paymentMethod: z.enum(["CASH", "JAZZCASH", "EASYPAISA", "BANK_TRANSFER"]),
  note: z.string().optional().nullable(),
});

export const changePasswordSchema = z
  .object({
    newPassword: z.string().min(4, "Password must be at least 4 characters"),
    confirmPassword: z.string().min(1, "Confirm password is required"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
