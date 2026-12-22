CREATE TYPE "khata_entry_type" AS ENUM('CREDIT', 'PAYMENT');--> statement-breakpoint
CREATE TYPE "user_role" AS ENUM('SUPER_ADMIN', 'OWNER', 'STAFF', 'CASHIER');--> statement-breakpoint
CREATE TABLE "khata_customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"sync_uid" text NOT NULL,
	"full_name" text NOT NULL,
	"phone" text,
	"email" text,
	"pan_number" text,
	"address" text,
	"balance_paisa" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"unit_name" text NOT NULL,
	"conversion_factor" integer NOT NULL,
	"bulk_barcode" text,
	"bulk_selling_price_paisa" integer,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL UNIQUE,
	"shop_name_en" text NOT NULL,
	"shop_name_np" text,
	"pan_vat_number" text,
	"address" text,
	"phone" text,
	"receipt_footer" text,
	"current_fiscal_year" text DEFAULT '2083/84' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid,
	"sync_uid" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL UNIQUE,
	"phone" text,
	"role" "user_role" DEFAULT 'STAFF'::"user_role" NOT NULL,
	"password_hash" text NOT NULL,
	"pin_hash" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "invoices" DROP CONSTRAINT "invoices_customer_id_customers_id_fkey";--> statement-breakpoint
ALTER TABLE "khata_entries" DROP CONSTRAINT "khata_entries_customer_id_customers_id_fkey";--> statement-breakpoint
DROP TABLE "customers";--> statement-breakpoint
ALTER TABLE "invoice_items" ADD COLUMN "qty_base" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "cashier_user_id" uuid;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "date_ad" text;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "cash_tendered_paisa" integer;--> statement-breakpoint
ALTER TABLE "invoices" ADD COLUMN "change_returned_paisa" integer;--> statement-breakpoint
ALTER TABLE "khata_entries" ADD COLUMN "created_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "name_en" text NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "base_unit_name" text DEFAULT 'pkt' NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "mrp_paisa" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice_items" DROP COLUMN "qty";--> statement-breakpoint
ALTER TABLE "khata_entries" DROP COLUMN "customer_name";--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN "name";--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN "unit_name";--> statement-breakpoint
ALTER TABLE "products" DROP COLUMN "unit_price_paisa";--> statement-breakpoint
ALTER TABLE "stock_batches" DROP COLUMN "sku_code";--> statement-breakpoint
ALTER TABLE "khata_entries" ALTER COLUMN "customer_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "khata_entries" ALTER COLUMN "entry_type" SET DATA TYPE "khata_entry_type" USING "entry_type"::"khata_entry_type";--> statement-breakpoint
ALTER TABLE "stock_batches" ALTER COLUMN "product_id" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_khata_customers_business_uid" ON "khata_customers" ("business_id","sync_uid");--> statement-breakpoint
CREATE INDEX "idx_khata_customers_business" ON "khata_customers" ("business_id");--> statement-breakpoint
CREATE INDEX "idx_khata_entries_customer" ON "khata_entries" ("customer_id");--> statement-breakpoint
CREATE INDEX "idx_product_units_product" ON "product_units" ("product_id");--> statement-breakpoint
CREATE INDEX "idx_product_units_business" ON "product_units" ("business_id");--> statement-breakpoint
CREATE INDEX "idx_stock_batches_product" ON "stock_batches" ("product_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_users_business_uid" ON "users" ("business_id","sync_uid");--> statement-breakpoint
CREATE INDEX "idx_users_business" ON "users" ("business_id");--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_customer_id_khata_customers_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "khata_customers"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_cashier_user_id_users_id_fkey" FOREIGN KEY ("cashier_user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "khata_customers" ADD CONSTRAINT "khata_customers_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "khata_entries" ADD CONSTRAINT "khata_entries_customer_id_khata_customers_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "khata_customers"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "khata_entries" ADD CONSTRAINT "khata_entries_created_by_user_id_users_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "product_units" ADD CONSTRAINT "product_units_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "product_units" ADD CONSTRAINT "product_units_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "shop_settings" ADD CONSTRAINT "shop_settings_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stock_batches" DROP CONSTRAINT "stock_batches_product_id_products_id_fkey", ADD CONSTRAINT "stock_batches_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE;