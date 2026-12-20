CREATE TABLE "person" (
	"sub" text PRIMARY KEY,
	"email" text,
	"name" text,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "view_as" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"actor_sub" text NOT NULL,
	"actor_email" text,
	"target_sub" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "view_as_open_by_actor" ON "view_as" ("actor_sub") WHERE ended_at is null;--> statement-breakpoint
ALTER TABLE "view_as" ADD CONSTRAINT "view_as_target_sub_person_sub_fkey" FOREIGN KEY ("target_sub") REFERENCES "person"("sub");