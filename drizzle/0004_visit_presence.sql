CREATE TABLE "visit_presence" (
	"code" text NOT NULL,
	"seat" smallint NOT NULL,
	"token_hash" text NOT NULL,
	"name" text NOT NULL,
	"area" text DEFAULT 'accueil' NOT NULL,
	"x" real DEFAULT 0 NOT NULL,
	"y" real DEFAULT 0 NOT NULL,
	"z" real DEFAULT 0 NOT NULL,
	"yaw" real DEFAULT 0 NOT NULL,
	"flags" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "visit_presence_code_seat_pk" PRIMARY KEY("code","seat"),
	CONSTRAINT "visit_presence_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE INDEX "visit_presence_updated_at_idx" ON "visit_presence" USING btree ("updated_at");