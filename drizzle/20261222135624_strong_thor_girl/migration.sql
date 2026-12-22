CREATE TABLE "khata_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"customer_id" uuid,
	"sync_uid" text NOT NULL,
	"customer_name" text NOT NULL,
	"entry_type" text NOT NULL,
	"amount_paisa" integer NOT NULL,
	"date_bs" text NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stock_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"product_id" uuid,
	"sync_uid" text NOT NULL,
	"sku_code" text NOT NULL,
	"batch_number" text,
	"supplier_name" text,
	"initial_qty_base" integer NOT NULL,
	"remaining_qty_base" integer NOT NULL,
	"cost_price_per_base_paisa" integer NOT NULL,
	"expiry_date_ad" text,
	"received_date_bs" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "businesses" ADD COLUMN "sync_api_token" text;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "sync_uid" text NOT NULL;--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "sync_uid" text NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "sync_uid" text NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "name_np" text;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "category" text DEFAULT 'OTHER' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "brand" text DEFAULT 'Generic' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "reorder_level_base" integer DEFAULT 24 NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "businesses" ADD CONSTRAINT "businesses_sync_api_token_key" UNIQUE("sync_api_token");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_customers_business_uid" ON "customers" ("business_id","sync_uid");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_invoices_business_uid" ON "invoices" ("business_id","sync_uid");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_khata_entries_business_uid" ON "khata_entries" ("business_id","sync_uid");--> statement-breakpoint
CREATE INDEX "idx_khata_entries_business" ON "khata_entries" ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_products_business_uid" ON "products" ("business_id","sync_uid");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_stock_batches_business_uid" ON "stock_batches" ("business_id","sync_uid");--> statement-breakpoint
CREATE INDEX "idx_stock_batches_business" ON "stock_batches" ("business_id");--> statement-breakpoint
ALTER TABLE "khata_entries" ADD CONSTRAINT "khata_entries_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "khata_entries" ADD CONSTRAINT "khata_entries_customer_id_customers_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "stock_batches" ADD CONSTRAINT "stock_batches_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stock_batches" ADD CONSTRAINT "stock_batches_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;