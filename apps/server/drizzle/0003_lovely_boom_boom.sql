ALTER TABLE "trips" ADD COLUMN "link_token" text;--> statement-breakpoint
ALTER TABLE "trips" ADD CONSTRAINT "trips_link_token_unique" UNIQUE("link_token");