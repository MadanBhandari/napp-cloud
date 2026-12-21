import {
  pgTable,
  pgEnum,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const businessTypeEnum = pgEnum("business_type", [
  "RETAIL_POS",
  "RESTAURANT",
  "CONSULTING",
  "CONTENT",
]);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "DRAFT",
  "ISSUED",
  "PAID",
  "VOID",
]);

export interface BusinessFeatureFlags {
  inventoryTracking: boolean;
  fefoBatches: boolean;
  barcodeScanning: boolean;
  udharoKhata: boolean;
  tableManagement: boolean;
  kitchenTickets: boolean;
  timeTracking: boolean;
  recurringRetainers: boolean;
  subscriptionAccess: boolean;
  offlinePosSync: boolean;
}

export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nameNp: text("name_np"),
  businessType: businessTypeEnum("business_type").notNull().default("RETAIL_POS"),
  panNumber: text("pan_number"),
  taxMode: text("tax_mode").notNull().default("PAN"), // 'PAN' | 'VAT'
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  currentFiscalYear: text("current_fiscal_year").notNull().default("2083/84"),
  planTier: text("plan_tier").notNull().default("STARTER"), // 'STARTER' | 'PRO' | 'ENTERPRISE'
  features: jsonb("features").$type<BusinessFeatureFlags>().notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    skuCode: text("sku_code").notNull(),
    barcode: text("barcode"),
    name: text("name").notNull(),
    unitName: text("unit_name").notNull().default("pkt"),
    unitPricePaisa: integer("unit_price_paisa").notNull(), // Integer paisa (NPR * 100)
    isVatExempt: boolean("is_vat_exempt").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_products_business_sku").on(t.businessId, t.skuCode),
    index("idx_products_business").on(t.businessId),
  ]
);

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    email: text("email"),
    panNumber: text("pan_number"),
    address: text("address"),
    udharoBalancePaisa: integer("udharo_balance_paisa").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [index("idx_customers_business").on(t.businessId)]
);

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").references(() => customers.id, {
      onDelete: "set null",
    }),
    fiscalYear: text("fiscal_year").notNull(),
    invoiceNumber: text("invoice_number").notNull(),
    dateBs: text("date_bs").notNull(),
    subtotalPaisa: integer("subtotal_paisa").notNull(),
    discountPaisa: integer("discount_paisa").notNull().default(0),
    vatAmountPaisa: integer("vat_amount_paisa").notNull().default(0),
    grandTotalPaisa: integer("grand_total_paisa").notNull(),
    paymentMethod: text("payment_method").notNull().default("CASH"),
    status: invoiceStatusEnum("status").notNull().default("ISSUED"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_invoices_business_fy_no").on(
      t.businessId,
      t.fiscalYear,
      t.invoiceNumber
    ),
    index("idx_invoices_business").on(t.businessId),
  ]
);

export const invoiceItems = pgTable(
  "invoice_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    productId: uuid("product_id").references(() => products.id, {
      onDelete: "set null",
    }),
    description: text("description").notNull(),
    qty: integer("qty").notNull(),
    unitPricePaisa: integer("unit_price_paisa").notNull(),
    lineTotalPaisa: integer("line_total_paisa").notNull(),
  },
  (t) => [
    index("idx_invoice_items_invoice").on(t.invoiceId),
    index("idx_invoice_items_business").on(t.businessId),
  ]
);
