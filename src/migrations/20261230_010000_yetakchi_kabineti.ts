import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_leader_threads_kind" AS ENUM('xabar', 'murojaat');
  CREATE TYPE "public"."enum_leader_threads_topic" AS ENUM('ariza', 'taklif', 'shikoyat');
  CREATE TYPE "public"."enum_leader_threads_status" AS ENUM('yangi', 'jarayonda', 'kengashda', 'yopildi');
  CREATE TYPE "public"."enum_leader_messages_dir" AS ENUM('azo', 'yetakchi', 'tizim');
  CREATE TYPE "public"."enum_leader_messages_file_kind" AS ENUM('rasm', 'fayl', 'ovoz', 'video');
  CREATE TYPE "public"."enum_leader_posts_status" AS ENUM('ketmoqda', 'tugadi');
  CREATE TYPE "public"."enum_leader_requests_kind" AS ENUM('sahifa', 'biriktirish', 'yetakchi', 'koordinator', 'chiqarish');
  CREATE TYPE "public"."enum_leader_requests_status" AS ENUM('kutmoqda', 'bajarildi', 'qabul', 'rad');
  CREATE TYPE "public"."enum_org_materials_kind" AS ENUM('yangilik', 'elon', 'maqola', 'tadbir', 'albom', 'video');
  CREATE TYPE "public"."enum_org_materials_status" AS ENUM('qoralama', 'navbatda', 'korilmoqda', 'qaytarildi', 'rad', 'rejada', 'elon', 'olindi');
  CREATE TYPE "public"."enum_org_logs_side" AS ENUM('tashkilot', 'matbuot', 'tizim');
  CREATE TYPE "public"."enum_org_appeals_status" AS ENUM('yangi', 'qabul', 'rad');
  ALTER TYPE "public"."enum_news_category" ADD VALUE 'maqola';
  ALTER TYPE "public"."enum__news_v_version_category" ADD VALUE 'maqola';
  CREATE TABLE "leader_threads" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_leader_threads_kind" NOT NULL,
  	"place" varchar NOT NULL,
  	"leader_chat_id" integer NOT NULL,
  	"member_id" integer,
  	"chat_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"topic" "enum_leader_threads_topic",
  	"status" "enum_leader_threads_status" DEFAULT 'yangi' NOT NULL,
  	"unread" numeric DEFAULT 0,
  	"last_text" varchar,
  	"last_dir" varchar,
  	"last_at" timestamp(3) with time zone,
  	"appeal_id" integer,
  	"key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "leader_messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"thread_id" integer NOT NULL,
  	"dir" "enum_leader_messages_dir" NOT NULL,
  	"text" varchar,
  	"file_id" varchar,
  	"file_name" varchar,
  	"file_kind" "enum_leader_messages_file_kind",
  	"failed" boolean DEFAULT false,
  	"key" varchar,
  	"copy" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "leader_posts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"place" varchar NOT NULL,
  	"leader_chat_id" integer NOT NULL,
  	"leader_name" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"status" "enum_leader_posts_status" DEFAULT 'ketmoqda' NOT NULL,
  	"total" numeric DEFAULT 0,
  	"sent" numeric DEFAULT 0,
  	"key" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "leader_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_leader_requests_kind" NOT NULL,
  	"status" "enum_leader_requests_status" NOT NULL,
  	"place" varchar NOT NULL,
  	"leader_id" integer,
  	"target_id" integer,
  	"target_name" varchar,
  	"data" jsonb,
  	"photo_id" integer,
  	"note" varchar,
  	"answer" varchar,
  	"decided_by" varchar,
  	"decided_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "org_photos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"place" varchar NOT NULL,
  	"media_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "org_materials_photos" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"photo_id" integer NOT NULL,
  	"alt" varchar
  );
  
  CREATE TABLE "org_materials" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"kind" "enum_org_materials_kind" NOT NULL,
  	"status" "enum_org_materials_status" DEFAULT 'qoralama' NOT NULL,
  	"place" varchar NOT NULL,
  	"created_by_id" integer,
  	"ready" boolean DEFAULT false,
  	"title" varchar,
  	"excerpt" varchar,
  	"body" varchar,
  	"event_date" timestamp(3) with time zone,
  	"event_place" varchar,
  	"album_type" varchar,
  	"video" varchar,
  	"author_name" varchar,
  	"togri" boolean DEFAULT false,
  	"huquq" boolean DEFAULT false,
  	"rozi" boolean DEFAULT false,
  	"voyaga" boolean DEFAULT false,
  	"first_sent_at" timestamp(3) with time zone,
  	"sent_at" timestamp(3) with time zone,
  	"due_at" timestamp(3) with time zone,
  	"reviewer_id" integer,
  	"review_at" timestamp(3) with time zone,
  	"scores" jsonb,
  	"quality" numeric,
  	"scored_by_id" integer,
  	"quality2" numeric,
  	"quality2_by" varchar,
  	"on_home" boolean DEFAULT false,
  	"to_channel" boolean DEFAULT false,
  	"scheduled_at" timestamp(3) with time zone,
  	"published_at" timestamp(3) with time zone,
  	"decided_by" varchar,
  	"news_id" integer,
  	"album_id" integer,
  	"video_doc_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "org_logs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"material_id" integer NOT NULL,
  	"side" "enum_org_logs_side" NOT NULL,
  	"by" varchar,
  	"act" varchar NOT NULL,
  	"note" varchar,
  	"data" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "org_ratings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"results" jsonb NOT NULL,
  	"by" varchar NOT NULL,
  	"closed_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "org_appeals" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"period" varchar NOT NULL,
  	"place" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"by" varchar,
  	"status" "enum_org_appeals_status" DEFAULT 'yangi' NOT NULL,
  	"answer" varchar,
  	"answered_by" varchar,
  	"due_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "org_blocks" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"place" varchar NOT NULL,
  	"reason" varchar NOT NULL,
  	"until" timestamp(3) with time zone NOT NULL,
  	"by" varchar NOT NULL,
  	"lifted_at" timestamp(3) with time zone,
  	"lifted_by" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "content_views" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"total" numeric DEFAULT 0 NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "yetakchi_sozlama" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"materiallar" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "appeals" ALTER COLUMN "email" DROP NOT NULL;
  ALTER TABLE "otts" ADD COLUMN "students" numeric;
  ALTER TABLE "news" ADD COLUMN "org" varchar;
  ALTER TABLE "news" ADD COLUMN "org_author" varchar;
  ALTER TABLE "news" ADD COLUMN "on_home" boolean DEFAULT false;
  ALTER TABLE "_news_v" ADD COLUMN "version_org" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_org_author" varchar;
  ALTER TABLE "_news_v" ADD COLUMN "version_on_home" boolean DEFAULT false;
  ALTER TABLE "albums" ADD COLUMN "org" varchar;
  ALTER TABLE "albums" ADD COLUMN "org_author" varchar;
  ALTER TABLE "videos" ADD COLUMN "org" varchar;
  ALTER TABLE "videos" ADD COLUMN "org_author" varchar;
  ALTER TABLE "officers" ADD COLUMN "kabinet_hash" varchar;
  ALTER TABLE "officers" ADD COLUMN "kabinet_secret" varchar;
  ALTER TABLE "officers" ADD COLUMN "kabinet_ozi" boolean DEFAULT false;
  ALTER TABLE "officers" ADD COLUMN "kabinet_xato" numeric DEFAULT 0;
  ALTER TABLE "officers" ADD COLUMN "kabinet_xato_at" timestamp(3) with time zone;
  ALTER TABLE "officers" ADD COLUMN "kabinet_at" timestamp(3) with time zone;
  ALTER TABLE "officers" ADD COLUMN "muallif" boolean DEFAULT false;
  ALTER TABLE "officers" ADD COLUMN "kabinet_ver" numeric DEFAULT 0;
  ALTER TABLE "tg_chats" ADD COLUMN "yt_rejim" varchar;
  ALTER TABLE "tg_chats" ADD COLUMN "yt_rejim_at" timestamp(3) with time zone;
  ALTER TABLE "tg_chats" ADD COLUMN "yt_elon_yoq" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "elon_vakolat" boolean DEFAULT false;
  ALTER TABLE "users" ADD COLUMN "elon_muddat" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "leader_threads_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "leader_messages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "leader_posts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "leader_requests_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "org_photos_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "org_materials_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "org_logs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "org_ratings_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "org_appeals_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "org_blocks_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "content_views_id" integer;
  ALTER TABLE "leader_threads" ADD CONSTRAINT "leader_threads_leader_chat_id_tg_chats_id_fk" FOREIGN KEY ("leader_chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leader_threads" ADD CONSTRAINT "leader_threads_member_id_memberships_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."memberships"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leader_threads" ADD CONSTRAINT "leader_threads_chat_id_tg_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leader_threads" ADD CONSTRAINT "leader_threads_appeal_id_appeals_id_fk" FOREIGN KEY ("appeal_id") REFERENCES "public"."appeals"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leader_messages" ADD CONSTRAINT "leader_messages_thread_id_leader_threads_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."leader_threads"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leader_posts" ADD CONSTRAINT "leader_posts_leader_chat_id_tg_chats_id_fk" FOREIGN KEY ("leader_chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leader_requests" ADD CONSTRAINT "leader_requests_leader_id_officers_id_fk" FOREIGN KEY ("leader_id") REFERENCES "public"."officers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leader_requests" ADD CONSTRAINT "leader_requests_target_id_officers_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."officers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "leader_requests" ADD CONSTRAINT "leader_requests_photo_id_membership_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."membership_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_photos" ADD CONSTRAINT "org_photos_media_id_media_id_fk" FOREIGN KEY ("media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_materials_photos" ADD CONSTRAINT "org_materials_photos_photo_id_org_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."org_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_materials_photos" ADD CONSTRAINT "org_materials_photos_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."org_materials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "org_materials" ADD CONSTRAINT "org_materials_created_by_id_officers_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."officers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_materials" ADD CONSTRAINT "org_materials_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_materials" ADD CONSTRAINT "org_materials_scored_by_id_users_id_fk" FOREIGN KEY ("scored_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_materials" ADD CONSTRAINT "org_materials_news_id_news_id_fk" FOREIGN KEY ("news_id") REFERENCES "public"."news"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_materials" ADD CONSTRAINT "org_materials_album_id_albums_id_fk" FOREIGN KEY ("album_id") REFERENCES "public"."albums"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_materials" ADD CONSTRAINT "org_materials_video_doc_id_videos_id_fk" FOREIGN KEY ("video_doc_id") REFERENCES "public"."videos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "org_logs" ADD CONSTRAINT "org_logs_material_id_org_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."org_materials"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "leader_threads_kind_idx" ON "leader_threads" USING btree ("kind");
  CREATE INDEX "leader_threads_place_idx" ON "leader_threads" USING btree ("place");
  CREATE INDEX "leader_threads_leader_chat_idx" ON "leader_threads" USING btree ("leader_chat_id");
  CREATE INDEX "leader_threads_member_idx" ON "leader_threads" USING btree ("member_id");
  CREATE INDEX "leader_threads_chat_idx" ON "leader_threads" USING btree ("chat_id");
  CREATE INDEX "leader_threads_status_idx" ON "leader_threads" USING btree ("status");
  CREATE INDEX "leader_threads_last_at_idx" ON "leader_threads" USING btree ("last_at");
  CREATE INDEX "leader_threads_appeal_idx" ON "leader_threads" USING btree ("appeal_id");
  CREATE UNIQUE INDEX "leader_threads_key_idx" ON "leader_threads" USING btree ("key");
  CREATE INDEX "leader_threads_updated_at_idx" ON "leader_threads" USING btree ("updated_at");
  CREATE INDEX "leader_threads_created_at_idx" ON "leader_threads" USING btree ("created_at");
  CREATE INDEX "leader_messages_thread_idx" ON "leader_messages" USING btree ("thread_id");
  CREATE UNIQUE INDEX "leader_messages_key_idx" ON "leader_messages" USING btree ("key");
  CREATE INDEX "leader_messages_copy_idx" ON "leader_messages" USING btree ("copy");
  CREATE INDEX "leader_messages_updated_at_idx" ON "leader_messages" USING btree ("updated_at");
  CREATE INDEX "leader_messages_created_at_idx" ON "leader_messages" USING btree ("created_at");
  CREATE INDEX "leader_posts_place_idx" ON "leader_posts" USING btree ("place");
  CREATE INDEX "leader_posts_leader_chat_idx" ON "leader_posts" USING btree ("leader_chat_id");
  CREATE INDEX "leader_posts_status_idx" ON "leader_posts" USING btree ("status");
  CREATE UNIQUE INDEX "leader_posts_key_idx" ON "leader_posts" USING btree ("key");
  CREATE INDEX "leader_posts_updated_at_idx" ON "leader_posts" USING btree ("updated_at");
  CREATE INDEX "leader_posts_created_at_idx" ON "leader_posts" USING btree ("created_at");
  CREATE INDEX "leader_requests_status_idx" ON "leader_requests" USING btree ("status");
  CREATE INDEX "leader_requests_place_idx" ON "leader_requests" USING btree ("place");
  CREATE INDEX "leader_requests_leader_idx" ON "leader_requests" USING btree ("leader_id");
  CREATE INDEX "leader_requests_target_idx" ON "leader_requests" USING btree ("target_id");
  CREATE INDEX "leader_requests_photo_idx" ON "leader_requests" USING btree ("photo_id");
  CREATE INDEX "leader_requests_updated_at_idx" ON "leader_requests" USING btree ("updated_at");
  CREATE INDEX "leader_requests_created_at_idx" ON "leader_requests" USING btree ("created_at");
  CREATE INDEX "org_photos_place_idx" ON "org_photos" USING btree ("place");
  CREATE INDEX "org_photos_media_idx" ON "org_photos" USING btree ("media_id");
  CREATE INDEX "org_photos_updated_at_idx" ON "org_photos" USING btree ("updated_at");
  CREATE INDEX "org_photos_created_at_idx" ON "org_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "org_photos_filename_idx" ON "org_photos" USING btree ("filename");
  CREATE INDEX "org_materials_photos_order_idx" ON "org_materials_photos" USING btree ("_order");
  CREATE INDEX "org_materials_photos_parent_id_idx" ON "org_materials_photos" USING btree ("_parent_id");
  CREATE INDEX "org_materials_photos_photo_idx" ON "org_materials_photos" USING btree ("photo_id");
  CREATE INDEX "org_materials_kind_idx" ON "org_materials" USING btree ("kind");
  CREATE INDEX "org_materials_status_idx" ON "org_materials" USING btree ("status");
  CREATE INDEX "org_materials_place_idx" ON "org_materials" USING btree ("place");
  CREATE INDEX "org_materials_created_by_idx" ON "org_materials" USING btree ("created_by_id");
  CREATE INDEX "org_materials_first_sent_at_idx" ON "org_materials" USING btree ("first_sent_at");
  CREATE INDEX "org_materials_due_at_idx" ON "org_materials" USING btree ("due_at");
  CREATE INDEX "org_materials_reviewer_idx" ON "org_materials" USING btree ("reviewer_id");
  CREATE INDEX "org_materials_scored_by_idx" ON "org_materials" USING btree ("scored_by_id");
  CREATE INDEX "org_materials_scheduled_at_idx" ON "org_materials" USING btree ("scheduled_at");
  CREATE INDEX "org_materials_published_at_idx" ON "org_materials" USING btree ("published_at");
  CREATE INDEX "org_materials_news_idx" ON "org_materials" USING btree ("news_id");
  CREATE INDEX "org_materials_album_idx" ON "org_materials" USING btree ("album_id");
  CREATE INDEX "org_materials_video_doc_idx" ON "org_materials" USING btree ("video_doc_id");
  CREATE INDEX "org_materials_updated_at_idx" ON "org_materials" USING btree ("updated_at");
  CREATE INDEX "org_materials_created_at_idx" ON "org_materials" USING btree ("created_at");
  CREATE INDEX "org_logs_material_idx" ON "org_logs" USING btree ("material_id");
  CREATE INDEX "org_logs_updated_at_idx" ON "org_logs" USING btree ("updated_at");
  CREATE INDEX "org_logs_created_at_idx" ON "org_logs" USING btree ("created_at");
  CREATE UNIQUE INDEX "org_ratings_key_idx" ON "org_ratings" USING btree ("key");
  CREATE INDEX "org_ratings_updated_at_idx" ON "org_ratings" USING btree ("updated_at");
  CREATE INDEX "org_ratings_created_at_idx" ON "org_ratings" USING btree ("created_at");
  CREATE UNIQUE INDEX "org_appeals_key_idx" ON "org_appeals" USING btree ("key");
  CREATE INDEX "org_appeals_period_idx" ON "org_appeals" USING btree ("period");
  CREATE INDEX "org_appeals_place_idx" ON "org_appeals" USING btree ("place");
  CREATE INDEX "org_appeals_status_idx" ON "org_appeals" USING btree ("status");
  CREATE INDEX "org_appeals_updated_at_idx" ON "org_appeals" USING btree ("updated_at");
  CREATE INDEX "org_appeals_created_at_idx" ON "org_appeals" USING btree ("created_at");
  CREATE INDEX "org_blocks_place_idx" ON "org_blocks" USING btree ("place");
  CREATE INDEX "org_blocks_until_idx" ON "org_blocks" USING btree ("until");
  CREATE INDEX "org_blocks_updated_at_idx" ON "org_blocks" USING btree ("updated_at");
  CREATE INDEX "org_blocks_created_at_idx" ON "org_blocks" USING btree ("created_at");
  CREATE UNIQUE INDEX "content_views_key_idx" ON "content_views" USING btree ("key");
  CREATE INDEX "content_views_updated_at_idx" ON "content_views" USING btree ("updated_at");
  CREATE INDEX "content_views_created_at_idx" ON "content_views" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_leader_threads_fk" FOREIGN KEY ("leader_threads_id") REFERENCES "public"."leader_threads"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_leader_messages_fk" FOREIGN KEY ("leader_messages_id") REFERENCES "public"."leader_messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_leader_posts_fk" FOREIGN KEY ("leader_posts_id") REFERENCES "public"."leader_posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_leader_requests_fk" FOREIGN KEY ("leader_requests_id") REFERENCES "public"."leader_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_org_photos_fk" FOREIGN KEY ("org_photos_id") REFERENCES "public"."org_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_org_materials_fk" FOREIGN KEY ("org_materials_id") REFERENCES "public"."org_materials"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_org_logs_fk" FOREIGN KEY ("org_logs_id") REFERENCES "public"."org_logs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_org_ratings_fk" FOREIGN KEY ("org_ratings_id") REFERENCES "public"."org_ratings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_org_appeals_fk" FOREIGN KEY ("org_appeals_id") REFERENCES "public"."org_appeals"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_org_blocks_fk" FOREIGN KEY ("org_blocks_id") REFERENCES "public"."org_blocks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_content_views_fk" FOREIGN KEY ("content_views_id") REFERENCES "public"."content_views"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "news_org_idx" ON "news" USING btree ("org");
  CREATE INDEX "_news_v_version_version_org_idx" ON "_news_v" USING btree ("version_org");
  CREATE INDEX "albums_org_idx" ON "albums" USING btree ("org");
  CREATE INDEX "videos_org_idx" ON "videos" USING btree ("org");
  CREATE INDEX "payload_locked_documents_rels_leader_threads_id_idx" ON "payload_locked_documents_rels" USING btree ("leader_threads_id");
  CREATE INDEX "payload_locked_documents_rels_leader_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("leader_messages_id");
  CREATE INDEX "payload_locked_documents_rels_leader_posts_id_idx" ON "payload_locked_documents_rels" USING btree ("leader_posts_id");
  CREATE INDEX "payload_locked_documents_rels_leader_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("leader_requests_id");
  CREATE INDEX "payload_locked_documents_rels_org_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("org_photos_id");
  CREATE INDEX "payload_locked_documents_rels_org_materials_id_idx" ON "payload_locked_documents_rels" USING btree ("org_materials_id");
  CREATE INDEX "payload_locked_documents_rels_org_logs_id_idx" ON "payload_locked_documents_rels" USING btree ("org_logs_id");
  CREATE INDEX "payload_locked_documents_rels_org_ratings_id_idx" ON "payload_locked_documents_rels" USING btree ("org_ratings_id");
  CREATE INDEX "payload_locked_documents_rels_org_appeals_id_idx" ON "payload_locked_documents_rels" USING btree ("org_appeals_id");
  CREATE INDEX "payload_locked_documents_rels_org_blocks_id_idx" ON "payload_locked_documents_rels" USING btree ("org_blocks_id");
  CREATE INDEX "payload_locked_documents_rels_content_views_id_idx" ON "payload_locked_documents_rels" USING btree ("content_views_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "leader_threads" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "leader_messages" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "leader_posts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "leader_requests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "org_photos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "org_materials_photos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "org_materials" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "org_logs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "org_ratings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "org_appeals" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "org_blocks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "content_views" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "yetakchi_sozlama" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "leader_threads" CASCADE;
  DROP TABLE "leader_messages" CASCADE;
  DROP TABLE "leader_posts" CASCADE;
  DROP TABLE "leader_requests" CASCADE;
  DROP TABLE "org_photos" CASCADE;
  DROP TABLE "org_materials_photos" CASCADE;
  DROP TABLE "org_materials" CASCADE;
  DROP TABLE "org_logs" CASCADE;
  DROP TABLE "org_ratings" CASCADE;
  DROP TABLE "org_appeals" CASCADE;
  DROP TABLE "org_blocks" CASCADE;
  DROP TABLE "content_views" CASCADE;
  DROP TABLE "yetakchi_sozlama" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_leader_threads_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_leader_messages_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_leader_posts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_leader_requests_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_org_photos_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_org_materials_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_org_logs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_org_ratings_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_org_appeals_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_org_blocks_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_content_views_fk";
  
  ALTER TABLE "news" ALTER COLUMN "category" SET DATA TYPE text;
  ALTER TABLE "news" ALTER COLUMN "category" SET DEFAULT 'kengash'::text;
  DROP TYPE "public"."enum_news_category";
  CREATE TYPE "public"."enum_news_category" AS ENUM('kengash', 'boshlangich', 'imkoniyat', 'tadbir');
  ALTER TABLE "news" ALTER COLUMN "category" SET DEFAULT 'kengash'::"public"."enum_news_category";
  ALTER TABLE "news" ALTER COLUMN "category" SET DATA TYPE "public"."enum_news_category" USING "category"::"public"."enum_news_category";
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" SET DATA TYPE text;
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" SET DEFAULT 'kengash'::text;
  DROP TYPE "public"."enum__news_v_version_category";
  CREATE TYPE "public"."enum__news_v_version_category" AS ENUM('kengash', 'boshlangich', 'imkoniyat', 'tadbir');
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" SET DEFAULT 'kengash'::"public"."enum__news_v_version_category";
  ALTER TABLE "_news_v" ALTER COLUMN "version_category" SET DATA TYPE "public"."enum__news_v_version_category" USING "version_category"::"public"."enum__news_v_version_category";
  DROP INDEX "news_org_idx";
  DROP INDEX "_news_v_version_version_org_idx";
  DROP INDEX "albums_org_idx";
  DROP INDEX "videos_org_idx";
  DROP INDEX "payload_locked_documents_rels_leader_threads_id_idx";
  DROP INDEX "payload_locked_documents_rels_leader_messages_id_idx";
  DROP INDEX "payload_locked_documents_rels_leader_posts_id_idx";
  DROP INDEX "payload_locked_documents_rels_leader_requests_id_idx";
  DROP INDEX "payload_locked_documents_rels_org_photos_id_idx";
  DROP INDEX "payload_locked_documents_rels_org_materials_id_idx";
  DROP INDEX "payload_locked_documents_rels_org_logs_id_idx";
  DROP INDEX "payload_locked_documents_rels_org_ratings_id_idx";
  DROP INDEX "payload_locked_documents_rels_org_appeals_id_idx";
  DROP INDEX "payload_locked_documents_rels_org_blocks_id_idx";
  DROP INDEX "payload_locked_documents_rels_content_views_id_idx";
  ALTER TABLE "appeals" ALTER COLUMN "email" SET NOT NULL;
  ALTER TABLE "otts" DROP COLUMN "students";
  ALTER TABLE "news" DROP COLUMN "org";
  ALTER TABLE "news" DROP COLUMN "org_author";
  ALTER TABLE "news" DROP COLUMN "on_home";
  ALTER TABLE "_news_v" DROP COLUMN "version_org";
  ALTER TABLE "_news_v" DROP COLUMN "version_org_author";
  ALTER TABLE "_news_v" DROP COLUMN "version_on_home";
  ALTER TABLE "albums" DROP COLUMN "org";
  ALTER TABLE "albums" DROP COLUMN "org_author";
  ALTER TABLE "videos" DROP COLUMN "org";
  ALTER TABLE "videos" DROP COLUMN "org_author";
  ALTER TABLE "officers" DROP COLUMN "kabinet_hash";
  ALTER TABLE "officers" DROP COLUMN "kabinet_secret";
  ALTER TABLE "officers" DROP COLUMN "kabinet_ozi";
  ALTER TABLE "officers" DROP COLUMN "kabinet_xato";
  ALTER TABLE "officers" DROP COLUMN "kabinet_xato_at";
  ALTER TABLE "officers" DROP COLUMN "kabinet_at";
  ALTER TABLE "officers" DROP COLUMN "muallif";
  ALTER TABLE "officers" DROP COLUMN "kabinet_ver";
  ALTER TABLE "tg_chats" DROP COLUMN "yt_rejim";
  ALTER TABLE "tg_chats" DROP COLUMN "yt_rejim_at";
  ALTER TABLE "tg_chats" DROP COLUMN "yt_elon_yoq";
  ALTER TABLE "users" DROP COLUMN "elon_vakolat";
  ALTER TABLE "users" DROP COLUMN "elon_muddat";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "leader_threads_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "leader_messages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "leader_posts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "leader_requests_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "org_photos_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "org_materials_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "org_logs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "org_ratings_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "org_appeals_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "org_blocks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "content_views_id";
  DROP TYPE "public"."enum_leader_threads_kind";
  DROP TYPE "public"."enum_leader_threads_topic";
  DROP TYPE "public"."enum_leader_threads_status";
  DROP TYPE "public"."enum_leader_messages_dir";
  DROP TYPE "public"."enum_leader_messages_file_kind";
  DROP TYPE "public"."enum_leader_posts_status";
  DROP TYPE "public"."enum_leader_requests_kind";
  DROP TYPE "public"."enum_leader_requests_status";
  DROP TYPE "public"."enum_org_materials_kind";
  DROP TYPE "public"."enum_org_materials_status";
  DROP TYPE "public"."enum_org_logs_side";
  DROP TYPE "public"."enum_org_appeals_status";`)
}
