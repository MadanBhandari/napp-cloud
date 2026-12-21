CREATE TYPE "business_type" AS ENUM('RETAIL_POS', 'RESTAURANT', 'CONSULTING', 'CONTENT');--> statement-breakpoint
CREATE TYPE "invoice_status" AS ENUM('DRAFT', 'ISSUED', 'PAID', 'VOID');--> statement-breakpoint
CREATE TABLE "businesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"slug" text NOT NULL UNIQUE,
	"name" text NOT NULL,
	"name_np" text,
	"business_type" "business_type" DEFAULT 'RETAIL_POS'::"business_type" NOT NULL,
	"pan_number" text,
	"tax_mode" text DEFAULT 'PAN' NOT NULL,
	"phone" text NOT NULL,
	"address" text NOT NULL,
	"current_fiscal_year" text DEFAULT '2083/84' NOT NULL,
	"plan_tier" text DEFAULT 'STARTER' NOT NULL,
	"features" jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"phone" text,
	"email" text,
	"pan_number" text,
	"address" text,
	"udharo_balance_paisa" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"invoice_id" uuid NOT NULL,
	"product_id" uuid,
	"description" text NOT NULL,
	"qty" integer NOT NULL,
	"unit_price_paisa" integer NOT NULL,
	"line_total_paisa" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"customer_id" uuid,
	"fiscal_year" text NOT NULL,
	"invoice_number" text NOT NULL,
	"date_bs" text NOT NULL,
	"subtotal_paisa" integer NOT NULL,
	"discount_paisa" integer DEFAULT 0 NOT NULL,
	"vat_amount_paisa" integer DEFAULT 0 NOT NULL,
	"grand_total_paisa" integer NOT NULL,
	"payment_method" text DEFAULT 'CASH' NOT NULL,
	"status" "invoice_status" DEFAULT 'ISSUED'::"invoice_status" NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"sku_code" text NOT NULL,
	"barcode" text,
	"name" text NOT NULL,
	"unit_name" text DEFAULT 'pkt' NOT NULL,
	"unit_price_paisa" integer NOT NULL,
	"is_vat_exempt" boolean DEFAULT false NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_customers_business" ON "customers" ("business_id");--> statement-breakpoint
CREATE INDEX "idx_invoice_items_invoice" ON "invoice_items" ("invoice_id");--> statement-breakpoint
CREATE INDEX "idx_invoice_items_business" ON "invoice_items" ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_invoices_business_fy_no" ON "invoices" ("business_id","fiscal_year","invoice_number");--> statement-breakpoint
CREATE INDEX "idx_invoices_business" ON "invoices" ("business_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_products_business_sku" ON "products" ("business_id","sku_code");--> statement-breakpoint
CREATE INDEX "idx_products_business" ON "products" ("business_id");--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_invoice_id_invoices_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "invoices"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_product_id_products_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_customer_id_customers_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;