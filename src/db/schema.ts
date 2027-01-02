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

export const userRoleEnum = pgEnum("user_role", [
  "SUPER_ADMIN",
  "OWNER",
  "STAFF",
  "CASHIER",
]);

export const invoiceStatusEnum = pgEnum("invoice_status", [
  "DRAFT",
  "ISSUED",
  "PAID",
  "VOID",
]);

export const khataEntryTypeEnum = pgEnum("khata_entry_type", [
  "CREDIT",
  "PAYMENT",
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

// ---------------------------------------------------------------------------
// 1. Businesses (Tenants)
// ---------------------------------------------------------------------------

export const businesses = pgTable("businesses", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  nameNp: text("name_np"),
  businessType: businessTypeEnum("business_type")
    .notNull()
    .default("RETAIL_POS"),
  panNumber: text("pan_number"),
  taxMode: text("tax_mode").notNull().default("PAN"),
  phone: text("phone").notNull(),
  address: text("address").notNull(),
  currentFiscalYear: text("current_fiscal_year").notNull().default("2083/84"),
  planTier: text("plan_tier").notNull().default("STARTER"),
  syncApiToken: text("sync_api_token").unique(),
  features: jsonb("features").$type<BusinessFeatureFlags>().notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 2. Users (Owners, Staff & Cashiers — scoped by business_id)
// ---------------------------------------------------------------------------

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    // Null only for platform SUPER_ADMIN who can view all businesses
    businessId: uuid("business_id").references(() => businesses.id, {
      onDelete: "cascade",
    }),
    syncUid: text("sync_uid").notNull(),
    fullName: text("full_name").notNull(),
    email: text("email").notNull().unique(),
    phone: text("phone"),
    role: userRoleEnum("role").notNull().default("STAFF"),
    // For cloud dashboard login
    passwordHash: text("password_hash").notNull(),
    // For offline POS PIN unlock (synced down to napp SQLite)
    pinHash: text("pin_hash"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_users_business_uid").on(t.businessId, t.syncUid),
    index("idx_users_business").on(t.businessId),
  ],
);

// ---------------------------------------------------------------------------
// 3. Shop Settings (Mirrors napp local shop_settings)
// ---------------------------------------------------------------------------

export const shopSettings = pgTable("shop_settings", {
  id: uuid("id").defaultRandom().primaryKey(),
  businessId: uuid("business_id")
    .notNull()
    .unique()
    .references(() => businesses.id, { onDelete: "cascade" }),
  shopNameEn: text("shop_name_en").notNull(),
  shopNameNp: text("shop_name_np"),
  panVatNumber: text("pan_vat_number"),
  address: text("address"),
  phone: text("phone"),
  receiptFooter: text("receipt_footer"),
  currentFiscalYear: text("current_fiscal_year").notNull().default("2083/84"),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// ---------------------------------------------------------------------------
// 4. Categories & Bulk Units (Carton / Case / Box conversions), Variants & Attributes
// ---------------------------------------------------------------------------
export interface CategoryBulkUnitPreset {
  unitName: string; // e.g. "Carton (30)", "Box (12)", "Crate (20)"
  conversionFactor: number; // base units per bulk unit
}

export interface CategoryVariantAttribute {
  key: string; // e.g. "ram", "storage", "size", "color"
  label: string; // e.g. "RAM", "Storage", "Size", "Color"
  options: string[]; // e.g. ["8GB", "12GB"], ["S", "M", "L", "XL"]
  required: boolean;
}

export interface CategoryConfig {
  defaultBaseUnit: string; // e.g. "pcs", "pkt", "bottle"
  bulkUnitPresets: CategoryBulkUnitPreset[];
  hasVariants: boolean;
  variantAttributes: CategoryVariantAttribute[];
  applicableBusinessTypes: (
    "RETAIL_POS" | "RESTAURANT" | "CONSULTING" | "CONTENT"
  )[];
}
export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id").references(() => businesses.id, {
      onDelete: "cascade",
    }), // null = Global Category (visible to all businesses)
    name: text("name").notNull(),
    nameNp: text("name_np"),
    isActive: boolean("is_active").notNull().default(true),
    config: jsonb("config")
      .$type<CategoryConfig>()
      .notNull()
      .default({
        defaultBaseUnit: "pcs",
        bulkUnitPresets: [],
        hasVariants: false,
        variantAttributes: [],
        applicableBusinessTypes: ["RETAIL_POS"],
      }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_categories_business_name").on(t.businessId, t.name),
    index("idx_categories_business").on(t.businessId),
  ],
);
// Explicit per-business category assignments (SUPER_ADMIN)
export const categoryAssignments = pgTable(
  "category_assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    isEnabled: boolean("is_enabled").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_cat_assignments_unique").on(t.categoryId, t.businessId),
    index("idx_cat_assignments_business").on(t.businessId),
  ],
);

// ---------------------------------------------------------------------------
// 4. Suppliers & Supplier Transactions (Payables / Udharo)
// ---------------------------------------------------------------------------
export const suppliers = pgTable(
  "suppliers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    contactPerson: text("contact_person"),
    phone: text("phone"),
    panNumber: text("pan_number"),
    address: text("address"),
    isActive: boolean("is_active").notNull().default(true),
    balancePaisa: integer("balance_paisa").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_suppliers_business_name").on(t.businessId, t.name),
    index("idx_suppliers_business").on(t.businessId),
  ],
);

export const supplierTxTypeEnum = pgEnum("supplier_tx_type", [
  "PURCHASE_BILL", // Increases payable balance (we owe more)
  "PAYMENT", // Decreases payable balance (we paid them)
  "RETURN", // Decreases payable balance (returned stock)
  "ADJUSTMENT", // Manual signed adjustment
]);

export const supplierTransactions = pgTable(
  "supplier_transactions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    supplierId: uuid("supplier_id")
      .notNull()
      .references(() => suppliers.id, { onDelete: "cascade" }),
    txType: supplierTxTypeEnum("tx_type").notNull(),
    amountPaisa: integer("amount_paisa").notNull(), // Positive amount (or signed for ADJUSTMENT)
    paymentMethod: text("payment_method").notNull().default("CASH"), // CASH | BANK | FONEPAY | CHEQUE | CREDIT
    referenceNo: text("reference_no"), // Bill #, Cheque #, or Transaction ID
    dateBs: text("date_bs").notNull(), // YYYY-MM-DD (BS)
    notes: text("notes"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_supplier_tx_business").on(t.businessId),
    index("idx_supplier_tx_supplier").on(t.supplierId),
  ],
);
// ---------------------------------------------------------------------------
// 4. Products & Bulk Units (Carton / Case / Box conversions)
// ---------------------------------------------------------------------------
export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    syncUid: text("sync_uid").notNull(),
    skuCode: text("sku_code").notNull(),
    barcode: text("barcode"),
    nameEn: text("name_en").notNull(),
    nameNp: text("name_np"),
    category: text("category").notNull().default("OTHER"),
    brand: text("brand").notNull().default("Generic"),
    // units: text("units").notNull().default("pcs"), // e.g. "pcs", "pkt", "bottle"
    // bulkUnits: jsonb("bulk_units").notNull().default([]),
    baseUnitName: text("base_unit_name").notNull().default("pkt"),
    mrpPaisa: integer("mrp_paisa").notNull(),
    isVatExempt: boolean("is_vat_exempt").notNull().default(false),
    reorderLevelBase: integer("reorder_level_base").notNull().default(24),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    categoryId: uuid("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    supplierId: uuid("supplier_id").references(() => suppliers.id, {
      onDelete: "set null",
    }),
    variantValues: jsonb("variant_values")
      .$type<Record<string, string>>()
      .notNull()
      .default({}),
  },
  (t) => [
    uniqueIndex("idx_products_business_sku").on(t.businessId, t.skuCode),
    uniqueIndex("idx_products_business_uid").on(t.businessId, t.syncUid),
    index("idx_products_business").on(t.businessId),
  ],
);

export const productUnits = pgTable(
  "product_units",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    unitName: text("unit_name").notNull(), // e.g. 'Carton (30)'
    conversionFactor: integer("conversion_factor").notNull(), // 30 base units
    bulkBarcode: text("bulk_barcode"),
    bulkSellingPricePaisa: integer("bulk_selling_price_paisa"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_product_units_product").on(t.productId),
    index("idx_product_units_business").on(t.businessId),
  ],
);

// ---------------------------------------------------------------------------
// 5. Stock Batches (FEFO Inventory & Distributor Purchases)
// ---------------------------------------------------------------------------

export const stockBatches = pgTable(
  "stock_batches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    syncUid: text("sync_uid").notNull(),
    batchNumber: text("batch_number"),
    supplierName: text("supplier_name"),
    supplierId: uuid("supplier_id").references(() => suppliers.id, {
      onDelete: "set null",
    }),
    initialQtyBase: integer("initial_qty_base").notNull(),
    remainingQtyBase: integer("remaining_qty_base").notNull(),
    costPricePerBasePaisa: integer("cost_price_per_base_paisa").notNull(),
    expiryDateAd: text("expiry_date_ad"),
    receivedDateBs: text("received_date_bs").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_stock_batches_business_uid").on(t.businessId, t.syncUid),
    index("idx_stock_batches_business").on(t.businessId),
    index("idx_stock_batches_product").on(t.productId),
  ],
);

// ---------------------------------------------------------------------------
// 6. Khata Customers & Udharo Entries
// ---------------------------------------------------------------------------

export const khataCustomers = pgTable(
  "khata_customers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    syncUid: text("sync_uid").notNull(),
    fullName: text("full_name").notNull(),
    phone: text("phone"),
    email: text("email"),
    panNumber: text("pan_number"),
    address: text("address"),
    balancePaisa: integer("balance_paisa").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_khata_customers_business_uid").on(t.businessId, t.syncUid),
    index("idx_khata_customers_business").on(t.businessId),
  ],
);

export const khataEntries = pgTable(
  "khata_entries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => khataCustomers.id, { onDelete: "cascade" }),
    syncUid: text("sync_uid").notNull(),
    entryType: khataEntryTypeEnum("entry_type").notNull(),
    amountPaisa: integer("amount_paisa").notNull(),
    dateBs: text("date_bs").notNull(),
    notes: text("notes"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_khata_entries_business_uid").on(t.businessId, t.syncUid),
    index("idx_khata_entries_customer").on(t.customerId),
    index("idx_khata_entries_business").on(t.businessId),
  ],
);

// ---------------------------------------------------------------------------
// 7. Invoices & Invoice Items
// ---------------------------------------------------------------------------

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id").references(() => khataCustomers.id, {
      onDelete: "set null",
    }),
    cashierUserId: uuid("cashier_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    syncUid: text("sync_uid").notNull(),
    fiscalYear: text("fiscal_year").notNull(),
    invoiceNumber: text("invoice_number").notNull(),
    dateBs: text("date_bs").notNull(),
    dateAd: text("date_ad"),
    subtotalPaisa: integer("subtotal_paisa").notNull(),
    discountPaisa: integer("discount_paisa").notNull().default(0),
    vatAmountPaisa: integer("vat_amount_paisa").notNull().default(0),
    grandTotalPaisa: integer("grand_total_paisa").notNull(),
    paymentMethod: text("payment_method").notNull().default("CASH"),
    cashTenderedPaisa: integer("cash_tendered_paisa"),
    changeReturnedPaisa: integer("change_returned_paisa"),
    status: invoiceStatusEnum("status").notNull().default("ISSUED"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_invoices_business_uid").on(t.businessId, t.syncUid),
    uniqueIndex("idx_invoices_business_fy_no").on(
      t.businessId,
      t.fiscalYear,
      t.invoiceNumber,
    ),
    index("idx_invoices_business").on(t.businessId),
  ],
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
    qtyBase: integer("qty_base").notNull(),
    unitPricePaisa: integer("unit_price_paisa").notNull(),
    lineTotalPaisa: integer("line_total_paisa").notNull(),
  },
  (t) => [
    index("idx_invoice_items_invoice").on(t.invoiceId),
    index("idx_invoice_items_business").on(t.businessId),
  ],
);

// content

export const socialPlatformEnum = pgEnum("social_platform", [
  "FACEBOOK",
  "YOUTUBE",
  "INSTAGRAM",
  "TIKTOK",
  "LINKEDIN",
  "X",
]);

export const contentStatusEnum = pgEnum("content_status", [
  "IDEA",
  "DRAFT",
  "SCHEDULED",
  "PUBLISHED",
  "FAILED",
]);

// Connected Social Pages / Channels per business
export const socialPages = pgTable(
  "social_pages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    platform: socialPlatformEnum("platform").notNull(),
    pageName: text("page_name").notNull(), // e.g. "Nepalijaya Digital Media"
    handle: text("handle"), // e.g. "@nepalimaya"
    pageUrl: text("page_url"), // e.g. "https://fb.com/nepalimaya"
    externalPageId: text("external_page_id"), // Meta Page ID / YT Channel ID
    accessTokenRef: text("access_token_ref"), // Encrypted token or vault key ref
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [index("idx_social_pages_business").on(t.businessId)],
);

// Content items & scheduled posts
export const contentPosts = pgTable(
  "content_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    socialPageId: uuid("social_page_id").references(() => socialPages.id, {
      onDelete: "set null",
    }),
    platform: socialPlatformEnum("platform").notNull(),
    title: text("title").notNull(),
    caption: text("caption"),
    mediaUrl: text("media_url"),
    contentType: text("content_type").notNull().default("POST"), // POST | REEL | VIDEO | SHORT | CAROUSEL
    hashtags: text("hashtags"),
    status: contentStatusEnum("status").notNull().default("DRAFT"),
    scheduledFor: timestamp("scheduled_for"),
    publishedAt: timestamp("published_at"),
    externalPostUrl: text("external_post_url"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
    ideaId: uuid("idea_id").references(() => contentIdeas.id, {
      onDelete: "set null",
    }),
  },
  (t) => [
    index("idx_content_posts_business").on(t.businessId),
    index("idx_content_posts_status").on(t.businessId, t.status),
  ],
);

// ---------------------------------------------------------------------------
// *** Blogs & Articles Items
// ---------------------------------------------------------------------------

export const articleTypeEnum = pgEnum("article_type", [
  "NEWS",
  "BLOG",
  "OPINION",
  "PRESS_RELEASE",
  "FEATURE",
]);

export const articleStatusEnum = pgEnum("article_status", [
  "DRAFT",
  "REVIEW",
  "SCHEDULED",
  "PUBLISHED",
  "ARCHIVED",
]);

export interface ArticleMediaItem {
  type: "IMAGE" | "VIDEO";
  url: string;
  caption?: string;
}

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    authorUserId: uuid("author_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    articleType: articleTypeEnum("article_type").notNull().default("NEWS"),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    excerpt: text("excerpt"),
    body: text("body").notNull(), // Markdown or plain/HTML article content
    category: text("category").notNull().default("GENERAL"),
    tags: text("tags"), // Comma-separated tags
    coverImageUrl: text("cover_image_url"),
    videoUrl: text("video_url"), // YouTube / MP4 embed URL
    mediaGallery: jsonb("media_gallery")
      .$type<ArticleMediaItem[]>()
      .notNull()
      .default([]),
    isFeatured: boolean("is_featured").notNull().default(false),
    status: articleStatusEnum("status").notNull().default("DRAFT"),
    scheduledFor: timestamp("scheduled_for"),
    publishedAt: timestamp("published_at"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_articles_business_slug").on(t.businessId, t.slug),
    index("idx_articles_business").on(t.businessId),
    index("idx_articles_status").on(t.businessId, t.status),
  ],
);

// content ideas
export const contentIdeaStatusEnum = pgEnum("content_idea_status", [
  "NEW",
  "RESEARCHING",
  "SCRIPTING",
  "READY",
  "USED",
  "ARCHIVED",
]);

export const contentIdeas = pgTable(
  "content_ideas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    topic: text("topic").notNull(), // e.g. "Ghorahi-Tulsipur road update"
    angleOrHook: text("angle_or_hook"), // Opening 3-second hook / thumbnail angle
    targetPlatform: socialPlatformEnum("target_platform")
      .notNull()
      .default("YOUTUBE"), // YOUTUBE | FACEBOOK | INSTAGRAM | TIKTOK | ...
    format: text("format").notNull().default("VIDEO"), // VIDEO | SHORT | REEL | POST | CAROUSEL
    scriptNotes: text("script_notes"), // Outline, talking points, references
    referenceUrls: text("reference_urls"), // Comma or newline separated links
    priority: text("priority").notNull().default("MEDIUM"), // LOW | MEDIUM | HIGH
    status: contentIdeaStatusEnum("status").notNull().default("NEW"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_content_ideas_business").on(t.businessId),
    index("idx_content_ideas_status").on(t.businessId, t.status),
  ],
);

// Purhase Order
export const purchaseOrderStatusEnum = pgEnum("purchase_order_status", [
  "DRAFT",
  "SENT",
  "APPROVED",
  "RECEIVED",
  "CANCELLED",
]);

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    businessId: uuid("business_id")
      .notNull()
      .references(() => businesses.id, { onDelete: "cascade" }),
    supplierId: uuid("supplier_id").references(() => suppliers.id, {
      onDelete: "set null",
    }),
    poNumber: text("po_number").notNull(),
    docKind: text("doc_kind").notNull().default("PURCHASE_ORDER"), // PURCHASE_ORDER | ESTIMATE
    dateBs: text("date_bs").notNull(),
    validUntilBs: text("valid_until_bs"),
    subtotalPaisa: integer("subtotal_paisa").notNull().default(0),
    discountPaisa: integer("discount_paisa").notNull().default(0),
    vatAmountPaisa: integer("vat_amount_paisa").notNull().default(0),
    grandTotalPaisa: integer("grand_total_paisa").notNull().default(0),
    status: purchaseOrderStatusEnum("status").notNull().default("DRAFT"),
    notes: text("notes"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("idx_po_business_number").on(t.businessId, t.poNumber),
    index("idx_po_business").on(t.businessId),
  ],
);

export const purchaseOrderItems = pgTable(
  "purchase_order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    purchaseOrderId: uuid("purchase_order_id")
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "restrict" }),
    unitName: text("unit_name").notNull().default("pcs"),
    conversionFactor: integer("conversion_factor").notNull().default(1),
    qtyOrdered: integer("qty_ordered").notNull(),
    unitCostPaisa: integer("unit_cost_paisa").notNull(),
    lineTotalPaisa: integer("line_total_paisa").notNull(),
  },
  (t) => [index("idx_po_items_po").on(t.purchaseOrderId)],
);
