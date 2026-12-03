CREATE TABLE IF NOT EXISTS "audience_hits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"site" text NOT NULL,
	"path" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "audience_hits_at_idx" ON "audience_hits" USING btree ("at");