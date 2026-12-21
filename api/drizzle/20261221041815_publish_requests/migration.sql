CREATE TABLE "publish_request" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"client_id" text NOT NULL,
	"app_id" text NOT NULL,
	"app_name" text NOT NULL,
	"developer_sub" text NOT NULL,
	"developer_email" text,
	"developer_name" text,
	"organization" text,
	"purpose" text,
	"app_url" text NOT NULL,
	"manifest_url" text NOT NULL,
	"manifest" jsonb NOT NULL,
	"stage" text NOT NULL,
	"status" text NOT NULL,
	"review" text NOT NULL,
	"reason" text,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "publish_request_by_client" ON "publish_request" ("client_id");--> statement-breakpoint
CREATE INDEX "publish_request_by_status" ON "publish_request" ("status");