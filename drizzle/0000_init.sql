CREATE TABLE "balance_changes" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"patch_id" text NOT NULL,
	"change" text NOT NULL,
	"detail" text NOT NULL,
	"verified" boolean NOT NULL
);
--> statement-breakpoint
CREATE TABLE "boss_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"sort" integer NOT NULL,
	"blurb" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "boss_materials" (
	"boss_id" text NOT NULL,
	"material_id" text NOT NULL,
	"qty" integer NOT NULL,
	"note" text,
	CONSTRAINT "boss_materials_boss_id_material_id_pk" PRIMARY KEY("boss_id","material_id")
);
--> statement-breakpoint
CREATE TABLE "bosses" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"category_id" text NOT NULL,
	"location" text NOT NULL,
	"min_torment" integer NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "build_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"build_id" text NOT NULL,
	"variant_id" text NOT NULL,
	"item_id" text NOT NULL,
	"slot" text NOT NULL,
	"requirement" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "build_skills" (
	"build_id" text NOT NULL,
	"variant_id" text NOT NULL,
	"skill_id" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "build_skills_build_id_variant_id_skill_id_pk" PRIMARY KEY("build_id","variant_id","skill_id")
);
--> statement-breakpoint
CREATE TABLE "build_variants" (
	"build_id" text NOT NULL,
	"variant_id" text NOT NULL,
	"name" text NOT NULL,
	"sort" integer NOT NULL,
	"data" jsonb NOT NULL,
	CONSTRAINT "build_variants_build_id_variant_id_pk" PRIMARY KEY("build_id","variant_id")
);
--> statement-breakpoint
CREATE TABLE "builds" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"class_id" text NOT NULL,
	"season_id" integer NOT NULL,
	"phase" text NOT NULL,
	"tier" text,
	"creator" text NOT NULL,
	"source_url" text NOT NULL,
	"source_updated_at" text,
	"detail" text NOT NULL,
	"needs_review" boolean DEFAULT false NOT NULL,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "change_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"version_id" integer NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"kind" text NOT NULL,
	"fields" jsonb DEFAULT '[]'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "citations" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"season" integer
);
--> statement-breakpoint
CREATE TABLE "classes" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"color" text NOT NULL,
	"resource" text,
	"mechanic" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "conflicts" (
	"id" text PRIMARY KEY NOT NULL,
	"item_id" text NOT NULL,
	"question" text NOT NULL,
	"claims" jsonb NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"resolution" text,
	"resolved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "data_sources" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"url" text NOT NULL,
	"mode" text NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"feed_url" text,
	"permission" text NOT NULL,
	"interval_minutes" integer,
	"cursor" text,
	"last_checked_at" timestamp with time zone,
	"last_success_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "dataset_versions" (
	"id" serial PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"source" text NOT NULL,
	"checksum" text NOT NULL,
	"payload" jsonb NOT NULL,
	"trees" jsonb NOT NULL,
	"summary" jsonb NOT NULL,
	"warnings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "drop_sources" (
	"item_id" text NOT NULL,
	"boss_id" text NOT NULL,
	"scope" text NOT NULL,
	"confidence" text NOT NULL,
	"citation_ids" jsonb NOT NULL,
	"observed_rate" real,
	CONSTRAINT "drop_sources_item_id_boss_id_pk" PRIMARY KEY("item_id","boss_id")
);
--> statement-breakpoint
CREATE TABLE "farming_recommendations" (
	"item_id" text NOT NULL,
	"role" text NOT NULL,
	"boss_id" text NOT NULL,
	"score" real NOT NULL,
	"reason" text NOT NULL,
	CONSTRAINT "farming_recommendations_item_id_role_pk" PRIMARY KEY("item_id","role")
);
--> statement-breakpoint
CREATE TABLE "item_classes" (
	"item_id" text NOT NULL,
	"class_id" text NOT NULL,
	CONSTRAINT "item_classes_item_id_class_id_pk" PRIMARY KEY("item_id","class_id")
);
--> statement-breakpoint
CREATE TABLE "items" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"search_name" text NOT NULL,
	"kind" text NOT NULL,
	"rarity" text NOT NULL,
	"slot" text NOT NULL,
	"type" text NOT NULL,
	"power" text,
	"data" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "materials" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"tier" integer NOT NULL,
	"ease" integer NOT NULL,
	"sources" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "news_articles" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"url" text NOT NULL,
	"category" text NOT NULL,
	"published_at" timestamp with time zone,
	"summary" text NOT NULL,
	"key_points" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"major" boolean DEFAULT false NOT NULL,
	"image_url" text,
	"content_hash" text NOT NULL,
	"reviewed" boolean DEFAULT false NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "news_links" (
	"news_id" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"verified" boolean DEFAULT false NOT NULL,
	CONSTRAINT "news_links_news_id_entity_entity_id_pk" PRIMARY KEY("news_id","entity","entity_id")
);
--> statement-breakpoint
CREATE TABLE "overrides" (
	"id" serial PRIMARY KEY NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text NOT NULL,
	"patch" jsonb NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "patches" (
	"id" text PRIMARY KEY NOT NULL,
	"build" text NOT NULL,
	"released_at" text NOT NULL,
	"season_id" integer NOT NULL,
	"url" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "seasons" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"starts_at" timestamp with time zone,
	"current" boolean NOT NULL,
	"has_data" boolean NOT NULL,
	"summary" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skills" (
	"id" text PRIMARY KEY NOT NULL,
	"class_id" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"description" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscribers" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"frequency" text NOT NULL,
	"topics" jsonb NOT NULL,
	"token" text NOT NULL,
	"confirmed_at" timestamp with time zone,
	"unsubscribed_at" timestamp with time zone,
	"last_sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscribers_email_unique" UNIQUE("email"),
	CONSTRAINT "subscribers_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "sync_runs" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" text NOT NULL,
	"trigger" text NOT NULL,
	"status" text DEFAULT 'running' NOT NULL,
	"attempts" integer DEFAULT 1 NOT NULL,
	"message" text,
	"version_id" integer,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "verified_changes" (
	"key" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "balance_changes" ADD CONSTRAINT "balance_changes_patch_id_patches_id_fk" FOREIGN KEY ("patch_id") REFERENCES "public"."patches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boss_materials" ADD CONSTRAINT "boss_materials_boss_id_bosses_id_fk" FOREIGN KEY ("boss_id") REFERENCES "public"."bosses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "boss_materials" ADD CONSTRAINT "boss_materials_material_id_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bosses" ADD CONSTRAINT "bosses_category_id_boss_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."boss_categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "build_items" ADD CONSTRAINT "build_items_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "build_items" ADD CONSTRAINT "build_items_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "build_skills" ADD CONSTRAINT "build_skills_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "build_skills" ADD CONSTRAINT "build_skills_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "build_variants" ADD CONSTRAINT "build_variants_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "builds" ADD CONSTRAINT "builds_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "builds" ADD CONSTRAINT "builds_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_log" ADD CONSTRAINT "change_log_version_id_dataset_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."dataset_versions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drop_sources" ADD CONSTRAINT "drop_sources_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drop_sources" ADD CONSTRAINT "drop_sources_boss_id_bosses_id_fk" FOREIGN KEY ("boss_id") REFERENCES "public"."bosses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "farming_recommendations" ADD CONSTRAINT "farming_recommendations_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "farming_recommendations" ADD CONSTRAINT "farming_recommendations_boss_id_bosses_id_fk" FOREIGN KEY ("boss_id") REFERENCES "public"."bosses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_classes" ADD CONSTRAINT "item_classes_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_classes" ADD CONSTRAINT "item_classes_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "news_links" ADD CONSTRAINT "news_links_news_id_news_articles_id_fk" FOREIGN KEY ("news_id") REFERENCES "public"."news_articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patches" ADD CONSTRAINT "patches_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skills" ADD CONSTRAINT "skills_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync_runs" ADD CONSTRAINT "sync_runs_version_id_dataset_versions_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."dataset_versions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "balance_entity_idx" ON "balance_changes" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "build_items_item_idx" ON "build_items" USING btree ("item_id");--> statement-breakpoint
CREATE INDEX "build_items_build_idx" ON "build_items" USING btree ("build_id");--> statement-breakpoint
CREATE INDEX "build_skills_skill_idx" ON "build_skills" USING btree ("skill_id");--> statement-breakpoint
CREATE INDEX "builds_class_phase_idx" ON "builds" USING btree ("class_id","phase");--> statement-breakpoint
CREATE INDEX "builds_season_idx" ON "builds" USING btree ("season_id");--> statement-breakpoint
CREATE INDEX "change_log_version_idx" ON "change_log" USING btree ("version_id");--> statement-breakpoint
CREATE INDEX "change_log_entity_idx" ON "change_log" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "versions_status_idx" ON "dataset_versions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "versions_checksum_idx" ON "dataset_versions" USING btree ("checksum");--> statement-breakpoint
CREATE INDEX "drop_sources_boss_idx" ON "drop_sources" USING btree ("boss_id");--> statement-breakpoint
CREATE INDEX "farming_boss_idx" ON "farming_recommendations" USING btree ("boss_id");--> statement-breakpoint
CREATE INDEX "item_classes_class_idx" ON "item_classes" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "items_kind_slot_idx" ON "items" USING btree ("kind","slot");--> statement-breakpoint
CREATE INDEX "items_rarity_idx" ON "items" USING btree ("rarity");--> statement-breakpoint
CREATE INDEX "items_search_idx" ON "items" USING btree ("search_name" text_pattern_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "news_url_idx" ON "news_articles" USING btree ("url");--> statement-breakpoint
CREATE INDEX "news_category_idx" ON "news_articles" USING btree ("category","published_at");--> statement-breakpoint
CREATE INDEX "news_links_entity_idx" ON "news_links" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "overrides_entity_idx" ON "overrides" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE INDEX "skills_class_idx" ON "skills" USING btree ("class_id");--> statement-breakpoint
CREATE INDEX "sync_runs_source_idx" ON "sync_runs" USING btree ("source_id","started_at");