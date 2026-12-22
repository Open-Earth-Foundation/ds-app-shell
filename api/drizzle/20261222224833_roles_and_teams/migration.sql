CREATE TABLE "app_access" (
	"role_assignment_id" uuid,
	"application" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "app_access_pkey" PRIMARY KEY("role_assignment_id","application")
);
--> statement-breakpoint
CREATE TABLE "city_record" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"country" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invitation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"email" text NOT NULL,
	"role" text NOT NULL,
	"city_record_id" uuid,
	"organisation_id" uuid,
	"applications" text[] DEFAULT '{}'::text[] NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"role_assignment_id" uuid,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	CONSTRAINT "invitation_one_scope" CHECK (num_nonnulls(city_record_id, organisation_id) = 1)
);
--> statement-breakpoint
CREATE TABLE "network_membership" (
	"city_record_id" uuid,
	"organisation_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "network_membership_pkey" PRIMARY KEY("city_record_id","organisation_id")
);
--> statement-breakpoint
CREATE TABLE "organisation" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" text NOT NULL,
	"kind" text DEFAULT 'network' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_assignment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"person_sub" text NOT NULL,
	"role" text NOT NULL,
	"city_record_id" uuid,
	"organisation_id" uuid,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "role_assignment_scope_fits_role" CHECK ((role in ('city-manager', 'city-user') and city_record_id is not null and organisation_id is null)
        or (role in ('support-group-manager', 'organisation-admin') and organisation_id is not null and city_record_id is null))
);
--> statement-breakpoint
CREATE TABLE "stage_viewer" (
	"city_record_id" uuid,
	"person_sub" text,
	"added_by" text,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stage_viewer_pkey" PRIMARY KEY("city_record_id","person_sub")
);
--> statement-breakpoint
CREATE TABLE "team_change" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_sub" text,
	"city_record_id" uuid,
	"organisation_id" uuid,
	"subject_sub" text,
	"subject_email" text,
	"action" text NOT NULL,
	"detail" jsonb DEFAULT '{}' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_one_pending_per_city" ON "invitation" ("email","city_record_id") WHERE status = 'pending' and city_record_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "invitation_one_pending_per_organisation" ON "invitation" ("email","organisation_id") WHERE status = 'pending' and organisation_id is not null;--> statement-breakpoint
CREATE INDEX "invitation_pending_by_email" ON "invitation" ("email") WHERE status = 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "role_assignment_one_per_city" ON "role_assignment" ("person_sub","city_record_id") WHERE city_record_id is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "role_assignment_one_per_organisation" ON "role_assignment" ("person_sub","organisation_id") WHERE organisation_id is not null;--> statement-breakpoint
CREATE INDEX "role_assignment_by_city" ON "role_assignment" ("city_record_id");--> statement-breakpoint
CREATE INDEX "role_assignment_by_organisation" ON "role_assignment" ("organisation_id");--> statement-breakpoint
CREATE INDEX "team_change_by_city" ON "team_change" ("city_record_id","at");--> statement-breakpoint
CREATE INDEX "team_change_by_organisation" ON "team_change" ("organisation_id","at");--> statement-breakpoint
ALTER TABLE "app_access" ADD CONSTRAINT "app_access_role_assignment_id_role_assignment_id_fkey" FOREIGN KEY ("role_assignment_id") REFERENCES "role_assignment"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_city_record_id_city_record_id_fkey" FOREIGN KEY ("city_record_id") REFERENCES "city_record"("id");--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_organisation_id_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id");--> statement-breakpoint
ALTER TABLE "invitation" ADD CONSTRAINT "invitation_role_assignment_id_role_assignment_id_fkey" FOREIGN KEY ("role_assignment_id") REFERENCES "role_assignment"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "network_membership" ADD CONSTRAINT "network_membership_city_record_id_city_record_id_fkey" FOREIGN KEY ("city_record_id") REFERENCES "city_record"("id");--> statement-breakpoint
ALTER TABLE "network_membership" ADD CONSTRAINT "network_membership_organisation_id_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id");--> statement-breakpoint
ALTER TABLE "role_assignment" ADD CONSTRAINT "role_assignment_person_sub_person_sub_fkey" FOREIGN KEY ("person_sub") REFERENCES "person"("sub");--> statement-breakpoint
ALTER TABLE "role_assignment" ADD CONSTRAINT "role_assignment_city_record_id_city_record_id_fkey" FOREIGN KEY ("city_record_id") REFERENCES "city_record"("id");--> statement-breakpoint
ALTER TABLE "role_assignment" ADD CONSTRAINT "role_assignment_organisation_id_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id");--> statement-breakpoint
ALTER TABLE "stage_viewer" ADD CONSTRAINT "stage_viewer_city_record_id_city_record_id_fkey" FOREIGN KEY ("city_record_id") REFERENCES "city_record"("id");--> statement-breakpoint
ALTER TABLE "stage_viewer" ADD CONSTRAINT "stage_viewer_person_sub_person_sub_fkey" FOREIGN KEY ("person_sub") REFERENCES "person"("sub");--> statement-breakpoint
ALTER TABLE "team_change" ADD CONSTRAINT "team_change_city_record_id_city_record_id_fkey" FOREIGN KEY ("city_record_id") REFERENCES "city_record"("id");--> statement-breakpoint
ALTER TABLE "team_change" ADD CONSTRAINT "team_change_organisation_id_organisation_id_fkey" FOREIGN KEY ("organisation_id") REFERENCES "organisation"("id");