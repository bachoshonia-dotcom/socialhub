-- AlterTable
ALTER TABLE "reports" ADD COLUMN     "resolved_at" TIMESTAMPTZ(6),
ADD COLUMN     "resolved_by" UUID,
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'open';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "banned_at" TIMESTAMPTZ(6),
ADD COLUMN     "is_admin" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "push_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_used_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "push_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "push_tokens_token_key" ON "push_tokens"("token");

-- CreateIndex
CREATE INDEX "push_tokens_user_id_idx" ON "push_tokens"("user_id");

-- CreateIndex
CREATE INDEX "reports_status_created_at_idx" ON "reports"("status", "created_at");

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_resolved_by_fkey" FOREIGN KEY ("resolved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ───────────── Security for the new columns / table ─────────────
ALTER TABLE reports ADD CONSTRAINT reports_status_check CHECK (status IN ('open', 'resolved', 'dismissed'));
ALTER TABLE push_tokens ADD CONSTRAINT push_tokens_platform_check CHECK (platform IN ('ios', 'android', 'web'));

-- users.is_admin / users.banned_at are NOT added to the column grants of the `authenticated` role
-- (see 20261202201000_supabase_security), so nobody can read or set them through the Supabase API.

-- reports: moderation columns are server-only; members can still only insert/read their own reports.
REVOKE UPDATE ON reports FROM authenticated;

-- push_tokens: a device token belongs to its owner only.
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON push_tokens FROM anon;
GRANT SELECT, INSERT, DELETE ON push_tokens TO authenticated;
CREATE POLICY push_tokens_select_own ON push_tokens FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY push_tokens_insert_own ON push_tokens FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
CREATE POLICY push_tokens_delete_own ON push_tokens FOR DELETE TO authenticated USING (user_id = auth.uid());
