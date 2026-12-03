-- AlterTable
ALTER TABLE "messages" ADD COLUMN     "audio_duration" INTEGER,
ADD COLUMN     "audio_url" TEXT,
ADD COLUMN     "call_id" UUID;

-- CreateTable
CREATE TABLE "calls" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "caller_id" UUID NOT NULL,
    "video" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'ringing',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answered_at" TIMESTAMPTZ(6),
    "ended_at" TIMESTAMPTZ(6),

    CONSTRAINT "calls_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "calls_conversation_id_created_at_idx" ON "calls"("conversation_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "calls_status_created_at_idx" ON "calls"("status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "messages_call_id_key" ON "messages"("call_id");

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_call_id_fkey" FOREIGN KEY ("call_id") REFERENCES "calls"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calls" ADD CONSTRAINT "calls_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "calls" ADD CONSTRAINT "calls_caller_id_fkey" FOREIGN KEY ("caller_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- ─── integrity ──────────────────────────────────────────────────────────
ALTER TABLE calls ADD CONSTRAINT calls_status_check CHECK (status IN ('ringing', 'active', 'ended', 'missed', 'declined'));
ALTER TABLE messages ADD CONSTRAINT messages_audio_duration_check CHECK (audio_duration IS NULL OR audio_duration BETWEEN 0 AND 600);

-- ─── RLS (see 20261202201000_supabase_security) ─────────────────────────
-- calls are created and updated by the server only; participants may read their conversation's calls.
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON calls FROM anon;
REVOKE INSERT, UPDATE, DELETE ON calls FROM authenticated;
GRANT SELECT ON calls TO authenticated;
CREATE POLICY calls_select ON calls FOR SELECT TO authenticated
  USING (app_private.is_participant(conversation_id, (SELECT auth.uid())));
