ALTER TABLE "commission_rules" ADD COLUMN "milestone_step" integer;--> statement-breakpoint
ALTER TABLE "commission_rules" ADD COLUMN "milestone_name" varchar(80);--> statement-breakpoint
ALTER TABLE "commission_rules" ADD COLUMN "milestone_proof_hint" varchar(200);--> statement-breakpoint
ALTER TABLE "recorded_sales" ADD COLUMN "commission_rule_id" integer;--> statement-breakpoint
ALTER TABLE "recorded_sales" ADD CONSTRAINT "recorded_sales_commission_rule_id_commission_rules_id_fk" FOREIGN KEY ("commission_rule_id") REFERENCES "public"."commission_rules"("id") ON DELETE no action ON UPDATE no action;