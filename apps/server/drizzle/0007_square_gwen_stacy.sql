ALTER TABLE "documents" ADD COLUMN "added_by" uuid;--> statement-breakpoint
ALTER TABLE "trip_members" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_added_by_trip_members_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."trip_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_members" ADD CONSTRAINT "trip_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "trip_members_user_idx" ON "trip_members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "trip_members_trip_user_idx" ON "trip_members" USING btree ("trip_id","user_id");--> statement-breakpoint
UPDATE "trip_members" SET "user_id" = "trips"."user_id" FROM "trips" WHERE "trips"."id" = "trip_members"."trip_id" AND "trip_members"."is_owner" = true;
