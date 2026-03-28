CREATE TYPE "public"."flow_trigger_type" AS ENUM('cron', 'manual', 'http', 'event');--> statement-breakpoint
CREATE TABLE "flow_triggers" (
	"id" text PRIMARY KEY NOT NULL,
	"flow_id" uuid NOT NULL,
	"type" "flow_trigger_type" NOT NULL,
	"name" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"cron_expression" text,
	"event_name" text,
	"http_key_hash" text,
	"payload_schema" jsonb,
	"payload" jsonb,
	"event_filter" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "flow_triggers" ADD CONSTRAINT "flow_triggers_flow_id_flows_id_fk" FOREIGN KEY ("flow_id") REFERENCES "public"."flows"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "flow_triggers_flow_id_idx" ON "flow_triggers" USING btree ("flow_id");--> statement-breakpoint
CREATE INDEX "flow_triggers_type_idx" ON "flow_triggers" USING btree ("type");--> statement-breakpoint
CREATE INDEX "flow_triggers_enabled_idx" ON "flow_triggers" USING btree ("enabled");--> statement-breakpoint
CREATE INDEX "flow_triggers_event_name_idx" ON "flow_triggers" USING btree ("event_name");--> statement-breakpoint
CREATE INDEX "flow_triggers_http_key_hash_idx" ON "flow_triggers" USING btree ("http_key_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "flow_triggers_http_key_hash_unique" ON "flow_triggers" USING btree ("http_key_hash");