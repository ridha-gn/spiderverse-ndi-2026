CREATE TABLE "log_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"timestamp" timestamp with time zone DEFAULT now() NOT NULL,
	"level" text NOT NULL,
	"component" text NOT NULL,
	"message" text NOT NULL,
	"fingerprint" text NOT NULL,
	"route" text,
	"user_action" text,
	"breadcrumbs" jsonb,
	"user_agent" text,
	"context" jsonb,
	"request_id" text,
	"session_id" text,
	"source" text NOT NULL,
	"scenario_id" text
);
--> statement-breakpoint
CREATE TABLE "scenarios" (
	"id" text PRIMARY KEY NOT NULL,
	"variant" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answer_time" text NOT NULL,
	"answer_component" text NOT NULL,
	"answer_action" text NOT NULL,
	"finished_at" timestamp with time zone,
	"duration_ms" integer
);
--> statement-breakpoint
CREATE INDEX "log_events_timestamp_idx" ON "log_events" USING btree ("timestamp");--> statement-breakpoint
CREATE INDEX "log_events_fingerprint_idx" ON "log_events" USING btree ("fingerprint");--> statement-breakpoint
CREATE INDEX "log_events_scenario_idx" ON "log_events" USING btree ("scenario_id","timestamp");