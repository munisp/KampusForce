ALTER TABLE "products" ALTER COLUMN "category" SET DATA TYPE varchar(80) USING "category"::text;--> statement-breakpoint
DROP TYPE "public"."product_category";
