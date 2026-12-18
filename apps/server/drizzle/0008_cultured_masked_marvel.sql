ALTER TABLE "idea_votes" DROP CONSTRAINT "idea_votes_idea_id_member_id_pk";--> statement-breakpoint
ALTER TABLE "idea_votes" ADD CONSTRAINT "idea_votes_idea_id_member_id_option_id_pk" PRIMARY KEY("idea_id","member_id","option_id");--> statement-breakpoint
ALTER TABLE "ideas" ADD COLUMN "multi" boolean DEFAULT false NOT NULL;