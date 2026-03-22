CREATE TABLE "flow_extra_data" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"flow_id" uuid NOT NULL,
	"node_id" uuid NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
DROP TABLE "flow_triggers" CASCADE;--> statement-breakpoint
ALTER TABLE "flow_extra_data" ADD CONSTRAINT "flow_extra_data_flow_id_flows_id_fk" FOREIGN KEY ("flow_id") REFERENCES "public"."flows"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
DROP TYPE "public"."flow_trigger_type";