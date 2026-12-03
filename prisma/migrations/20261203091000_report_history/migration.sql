-- DropForeignKey
ALTER TABLE "reports" DROP CONSTRAINT "reports_post_id_fkey";

-- AlterTable
ALTER TABLE "reports" ADD COLUMN     "post_excerpt" TEXT,
ALTER COLUMN "post_id" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- backfill snapshots for existing reports
UPDATE reports r SET post_excerpt = left(p.content, 200) FROM posts p WHERE p.id = r.post_id AND r.post_excerpt IS NULL;
