CREATE TABLE "document_shares" (
	"document_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	CONSTRAINT "document_shares_document_id_member_id_pk" PRIMARY KEY("document_id","member_id")
);
--> statement-breakpoint
ALTER TABLE "documents" ADD COLUMN "shared_with_all" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "trip_members" ADD COLUMN "link_token" text;--> statement-breakpoint
ALTER TABLE "document_shares" ADD CONSTRAINT "document_shares_document_id_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document_shares" ADD CONSTRAINT "document_shares_member_id_trip_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."trip_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trip_members" ADD CONSTRAINT "trip_members_link_token_unique" UNIQUE("link_token");