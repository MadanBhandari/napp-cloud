CREATE TYPE "content_status" AS ENUM('IDEA', 'DRAFT', 'SCHEDULED', 'PUBLISHED', 'FAILED');--> statement-breakpoint
CREATE TYPE "social_platform" AS ENUM('FACEBOOK', 'YOUTUBE', 'INSTAGRAM', 'TIKTOK', 'LINKEDIN', 'X');--> statement-breakpoint
CREATE TABLE "content_posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"social_page_id" uuid,
	"platform" "social_platform" NOT NULL,
	"title" text NOT NULL,
	"caption" text,
	"media_url" text,
	"content_type" text DEFAULT 'POST' NOT NULL,
	"hashtags" text,
	"status" "content_status" DEFAULT 'DRAFT'::"content_status" NOT NULL,
	"scheduled_for" timestamp,
	"published_at" timestamp,
	"external_post_url" text,
	"created_by_user_id" uuid,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_id" uuid NOT NULL,
	"platform" "social_platform" NOT NULL,
	"page_name" text NOT NULL,
	"handle" text,
	"page_url" text,
	"external_page_id" text,
	"access_token_ref" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "idx_content_posts_business" ON "content_posts" ("business_id");--> statement-breakpoint
CREATE INDEX "idx_content_posts_status" ON "content_posts" ("business_id","status");--> statement-breakpoint
CREATE INDEX "idx_social_pages_business" ON "social_pages" ("business_id");--> statement-breakpoint
ALTER TABLE "content_posts" ADD CONSTRAINT "content_posts_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "content_posts" ADD CONSTRAINT "content_posts_social_page_id_social_pages_id_fkey" FOREIGN KEY ("social_page_id") REFERENCES "social_pages"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "content_posts" ADD CONSTRAINT "content_posts_created_by_user_id_users_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "social_pages" ADD CONSTRAINT "social_pages_business_id_businesses_id_fkey" FOREIGN KEY ("business_id") REFERENCES "businesses"("id") ON DELETE CASCADE;