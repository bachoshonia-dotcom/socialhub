-- ════════════════════════════════════════════════════════════════════════
-- SocialHub — Supabase security layer
--   1. Data integrity constraints
--   2. Counter triggers (posts.likes_count / posts.comments_count)
--   3. Supabase compatibility shim (roles + auth.uid()) for plain PostgreSQL
--   4. Helper functions (SECURITY DEFINER, in a non-exposed schema)
--   5. Row Level Security policies
--   6. Grants (anon gets nothing; authenticated gets column-limited access)
--   7. Expired-story cleanup (+ pg_cron schedule when available)
--
-- The Next.js server connects as the table owner, which bypasses RLS; it enforces
-- the same rules in application code (src/lib/privacy.ts). These policies protect the
-- database when it is reached any other way, e.g. Supabase's Data API / supabase-js.
-- ════════════════════════════════════════════════════════════════════════

-- ─── 1. Constraints ─────────────────────────────────────────────────────
ALTER TABLE users      ADD CONSTRAINT users_email_lowercase CHECK (email = lower(email));
ALTER TABLE posts      ADD CONSTRAINT posts_privacy_check    CHECK (privacy IN ('public', 'friends', 'only_me'));
ALTER TABLE posts      ADD CONSTRAINT posts_media_type_check CHECK (media_type IN ('text', 'image', 'video'));
ALTER TABLE posts      ADD CONSTRAINT posts_content_length   CHECK (char_length(content) <= 10000);
ALTER TABLE comments   ADD CONSTRAINT comments_content_length CHECK (char_length(content) BETWEEN 1 AND 5000);
ALTER TABLE likes      ADD CONSTRAINT likes_one_target CHECK ((post_id IS NULL) <> (comment_id IS NULL));
ALTER TABLE likes      ADD CONSTRAINT likes_reaction_type_check CHECK (reaction_type IN ('LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY'));
ALTER TABLE friendships ADD CONSTRAINT friendships_status_check CHECK (status IN ('pending', 'accepted', 'blocked'));
ALTER TABLE friendships ADD CONSTRAINT friendships_not_self CHECK (requester_id <> receiver_id);
CREATE UNIQUE INDEX friendships_pair_key ON friendships (LEAST(requester_id, receiver_id), GREATEST(requester_id, receiver_id));
ALTER TABLE follows    ADD CONSTRAINT follows_not_self CHECK (follower_id <> following_id);
ALTER TABLE groups     ADD CONSTRAINT groups_privacy_check CHECK (privacy IN ('public', 'private'));
ALTER TABLE group_members ADD CONSTRAINT group_members_role_check   CHECK (role IN ('admin', 'member'));
ALTER TABLE group_members ADD CONSTRAINT group_members_status_check CHECK (status IN ('active', 'pending'));
ALTER TABLE event_responses ADD CONSTRAINT event_responses_status_check CHECK (status IN ('going', 'interested'));
ALTER TABLE listings   ADD CONSTRAINT listings_price_check CHECK (price >= 0);

-- ─── 3. Supabase compatibility shim (no-ops on Supabase) ────────────────
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN EXECUTE 'CREATE SCHEMA auth'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'auth' AND p.proname = 'uid'
  ) THEN
    EXECUTE $f$
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $body$
        SELECT nullif(coalesce(
          current_setting('request.jwt.claim.sub', true),
          (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')
        ), '')::uuid
      $body$
    $f$;
    EXECUTE 'GRANT USAGE ON SCHEMA auth TO anon, authenticated';
    EXECUTE 'GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated';
  END IF;
END $$;

-- ─── 4. Helper functions ────────────────────────────────────────────────
CREATE SCHEMA IF NOT EXISTS app_private;
REVOKE ALL ON SCHEMA app_private FROM PUBLIC;
GRANT USAGE ON SCHEMA app_private TO authenticated;

CREATE OR REPLACE FUNCTION app_private.is_blocked(a uuid, b uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM friendships f
    WHERE f.status = 'blocked'
      AND ((f.requester_id = a AND f.receiver_id = b) OR (f.requester_id = b AND f.receiver_id = a))
  )
$$;

CREATE OR REPLACE FUNCTION app_private.are_friends(a uuid, b uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM friendships f
    WHERE f.status = 'accepted'
      AND ((f.requester_id = a AND f.receiver_id = b) OR (f.requester_id = b AND f.receiver_id = a))
  )
$$;

CREATE OR REPLACE FUNCTION app_private.is_group_member(g uuid, u uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g AND m.user_id = u AND m.status = 'active')
$$;

CREATE OR REPLACE FUNCTION app_private.is_group_admin(g uuid, u uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM group_members m WHERE m.group_id = g AND m.user_id = u AND m.status = 'active' AND m.role = 'admin')
$$;

CREATE OR REPLACE FUNCTION app_private.can_view_group_content(g uuid, u uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM groups gr WHERE gr.id = g AND gr.privacy = 'public') OR app_private.is_group_member(g, u)
$$;

-- The single source of truth for post visibility (mirrored in src/lib/privacy.ts)
CREATE OR REPLACE FUNCTION app_private.can_view_post(p uuid, u uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM posts po
    WHERE po.id = p
      AND (
        po.user_id = u
        OR (
          u IS NOT NULL
          AND NOT app_private.is_blocked(po.user_id, u)
          AND (po.privacy = 'public' OR (po.privacy = 'friends' AND app_private.are_friends(po.user_id, u)))
          AND (po.group_id IS NULL OR app_private.can_view_group_content(po.group_id, u))
        )
      )
  )
$$;

CREATE OR REPLACE FUNCTION app_private.can_view_comment(c uuid, u uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM comments cm WHERE cm.id = c AND app_private.can_view_post(cm.post_id, u))
$$;

CREATE OR REPLACE FUNCTION app_private.is_participant(c uuid, u uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM conversation_participants cp WHERE cp.conversation_id = c AND cp.user_id = u)
$$;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app_private FROM PUBLIC;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app_private TO authenticated;

-- ─── 2. Counter triggers ────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION app_private.trg_post_likes_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.post_id IS NOT NULL THEN
    UPDATE posts SET likes_count = likes_count + 1 WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' AND OLD.post_id IS NOT NULL THEN
    UPDATE posts SET likes_count = GREATEST(likes_count - 1, 0) WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER likes_count_trg AFTER INSERT OR DELETE ON likes
  FOR EACH ROW EXECUTE FUNCTION app_private.trg_post_likes_count();

CREATE OR REPLACE FUNCTION app_private.trg_post_comments_count() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE posts SET comments_count = comments_count + 1 WHERE id = NEW.post_id;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE posts SET comments_count = GREATEST(comments_count - 1, 0) WHERE id = OLD.post_id;
  END IF;
  RETURN NULL;
END $$;
CREATE TRIGGER comments_count_trg AFTER INSERT OR DELETE ON comments
  FOR EACH ROW EXECUTE FUNCTION app_private.trg_post_comments_count();

-- ─── 5. Row Level Security ──────────────────────────────────────────────
ALTER TABLE users                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE password_reset_tokens     ENABLE ROW LEVEL SECURITY;
ALTER TABLE posts                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_tags                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE comments                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE likes                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_posts               ENABLE ROW LEVEL SECURITY;
ALTER TABLE hidden_posts              ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE friendships               ENABLE ROW LEVEL SECURITY;
ALTER TABLE follows                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE stories                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE story_views               ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members             ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversations             ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications             ENABLE ROW LEVEL SECURITY;
ALTER TABLE listings                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE pages                     ENABLE ROW LEVEL SECURITY;
ALTER TABLE page_follows              ENABLE ROW LEVEL SECURITY;
ALTER TABLE events                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_responses           ENABLE ROW LEVEL SECURITY;
ALTER TABLE _prisma_migrations        ENABLE ROW LEVEL SECURITY;
-- password_reset_tokens and _prisma_migrations: RLS on, no policies → nobody but the server.

-- users
CREATE POLICY users_select ON users FOR SELECT TO authenticated
  USING (id = (SELECT auth.uid()) OR NOT app_private.is_blocked(id, (SELECT auth.uid())));
CREATE POLICY users_update_self ON users FOR UPDATE TO authenticated
  USING (id = (SELECT auth.uid())) WITH CHECK (id = (SELECT auth.uid()));

-- posts: public / friends / only_me + groups + blocks
CREATE POLICY posts_select ON posts FOR SELECT TO authenticated
  USING (app_private.can_view_post(id, (SELECT auth.uid())));
CREATE POLICY posts_insert ON posts FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid())
    AND (group_id IS NULL OR app_private.is_group_member(group_id, (SELECT auth.uid())))
    AND (page_id IS NULL OR EXISTS (SELECT 1 FROM pages pg WHERE pg.id = page_id AND pg.owner_id = (SELECT auth.uid())))
  );
CREATE POLICY posts_update_own ON posts FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY posts_delete ON posts FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (group_id IS NOT NULL AND app_private.is_group_admin(group_id, (SELECT auth.uid()))));

-- post_tags
CREATE POLICY post_tags_select ON post_tags FOR SELECT TO authenticated
  USING (app_private.can_view_post(post_id, (SELECT auth.uid())));
CREATE POLICY post_tags_insert ON post_tags FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM posts p WHERE p.id = post_id AND p.user_id = (SELECT auth.uid())));
CREATE POLICY post_tags_delete ON post_tags FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR EXISTS (SELECT 1 FROM posts p WHERE p.id = post_id AND p.user_id = (SELECT auth.uid())));

-- comments
CREATE POLICY comments_select ON comments FOR SELECT TO authenticated
  USING (app_private.can_view_post(post_id, (SELECT auth.uid())));
CREATE POLICY comments_insert ON comments FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND app_private.can_view_post(post_id, (SELECT auth.uid())));
CREATE POLICY comments_update_own ON comments FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY comments_delete ON comments FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR EXISTS (SELECT 1 FROM posts p WHERE p.id = post_id AND p.user_id = (SELECT auth.uid())));

-- likes (post reactions + comment likes)
CREATE POLICY likes_select ON likes FOR SELECT TO authenticated
  USING (
    (post_id IS NOT NULL AND app_private.can_view_post(post_id, (SELECT auth.uid())))
    OR (comment_id IS NOT NULL AND app_private.can_view_comment(comment_id, (SELECT auth.uid())))
  );
CREATE POLICY likes_insert ON likes FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid()) AND (
      (post_id IS NOT NULL AND app_private.can_view_post(post_id, (SELECT auth.uid())))
      OR (comment_id IS NOT NULL AND app_private.can_view_comment(comment_id, (SELECT auth.uid())))
    )
  );
CREATE POLICY likes_update_own ON likes FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY likes_delete_own ON likes FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- saved / hidden / reports: strictly personal
CREATE POLICY saved_posts_own ON saved_posts FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY hidden_posts_own ON hidden_posts FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY reports_insert_own ON reports FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY reports_select_own ON reports FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- friendships
CREATE POLICY friendships_select ON friendships FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) IN (requester_id, receiver_id));
CREATE POLICY friendships_insert ON friendships FOR INSERT TO authenticated
  WITH CHECK (requester_id = (SELECT auth.uid()) AND status IN ('pending', 'blocked'));
CREATE POLICY friendships_accept ON friendships FOR UPDATE TO authenticated
  USING (receiver_id = (SELECT auth.uid()) AND status = 'pending')
  WITH CHECK (receiver_id = (SELECT auth.uid()) AND status = 'accepted');
CREATE POLICY friendships_delete ON friendships FOR DELETE TO authenticated
  USING (requester_id = (SELECT auth.uid()) OR (receiver_id = (SELECT auth.uid()) AND status <> 'blocked'));

-- follows
CREATE POLICY follows_select ON follows FOR SELECT TO authenticated USING (true);
CREATE POLICY follows_insert ON follows FOR INSERT TO authenticated
  WITH CHECK (follower_id = (SELECT auth.uid()) AND NOT app_private.is_blocked(follower_id, following_id));
CREATE POLICY follows_delete ON follows FOR DELETE TO authenticated
  USING (follower_id = (SELECT auth.uid()));

-- stories: only you and your friends, and only until they expire
CREATE POLICY stories_select ON stories FOR SELECT TO authenticated
  USING (
    expires_at > now()
    AND (user_id = (SELECT auth.uid()) OR app_private.are_friends(user_id, (SELECT auth.uid())))
  );
CREATE POLICY stories_insert ON stories FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND expires_at <= now() + interval '24 hours 5 minutes');
CREATE POLICY stories_delete ON stories FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY story_views_select ON story_views FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR EXISTS (SELECT 1 FROM stories s WHERE s.id = story_id AND s.user_id = (SELECT auth.uid())));
CREATE POLICY story_views_write ON story_views FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()) AND EXISTS (SELECT 1 FROM stories s WHERE s.id = story_id));
CREATE POLICY story_views_update ON story_views FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- groups (a private group's name/description is discoverable; its posts are not)
CREATE POLICY groups_select ON groups FOR SELECT TO authenticated USING (true);
CREATE POLICY groups_insert ON groups FOR INSERT TO authenticated WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY groups_update ON groups FOR UPDATE TO authenticated
  USING (app_private.is_group_admin(id, (SELECT auth.uid())));
CREATE POLICY groups_delete ON groups FOR DELETE TO authenticated
  USING (owner_id = (SELECT auth.uid()) OR app_private.is_group_admin(id, (SELECT auth.uid())));

CREATE POLICY group_members_select ON group_members FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR app_private.can_view_group_content(group_id, (SELECT auth.uid())));
CREATE POLICY group_members_join ON group_members FOR INSERT TO authenticated
  WITH CHECK (
    user_id = (SELECT auth.uid()) AND (
      -- regular join: member, active for public groups / pending for private groups
      (role = 'member' AND EXISTS (
        SELECT 1 FROM groups g WHERE g.id = group_id
          AND status = CASE WHEN g.privacy = 'public' THEN 'active' ELSE 'pending' END))
      -- the owner adds themselves as the first admin
      OR (role = 'admin' AND EXISTS (SELECT 1 FROM groups g WHERE g.id = group_id AND g.owner_id = (SELECT auth.uid())))
    )
  );
CREATE POLICY group_members_admin_update ON group_members FOR UPDATE TO authenticated
  USING (app_private.is_group_admin(group_id, (SELECT auth.uid())));
CREATE POLICY group_members_delete ON group_members FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()) OR app_private.is_group_admin(group_id, (SELECT auth.uid())));

-- messenger: participants only
CREATE POLICY conversations_select ON conversations FOR SELECT TO authenticated
  USING (app_private.is_participant(id, (SELECT auth.uid())));
CREATE POLICY conversations_update ON conversations FOR UPDATE TO authenticated
  USING (app_private.is_participant(id, (SELECT auth.uid())));
CREATE POLICY participants_select ON conversation_participants FOR SELECT TO authenticated
  USING (app_private.is_participant(conversation_id, (SELECT auth.uid())));
CREATE POLICY participants_update_own ON conversation_participants FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY messages_select ON messages FOR SELECT TO authenticated
  USING (app_private.is_participant(conversation_id, (SELECT auth.uid())));
CREATE POLICY messages_insert ON messages FOR INSERT TO authenticated
  WITH CHECK (sender_id = (SELECT auth.uid()) AND app_private.is_participant(conversation_id, (SELECT auth.uid())));
CREATE POLICY messages_mark_read ON messages FOR UPDATE TO authenticated
  USING (sender_id <> (SELECT auth.uid()) AND app_private.is_participant(conversation_id, (SELECT auth.uid())));

-- notifications: only the recipient; created by the server only
CREATE POLICY notifications_select_own ON notifications FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY notifications_update_own ON notifications FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY notifications_delete_own ON notifications FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- marketplace / pages / events: readable by all signed-in users, writable by owners
CREATE POLICY listings_select ON listings FOR SELECT TO authenticated USING (true);
CREATE POLICY listings_write ON listings FOR ALL TO authenticated
  USING (seller_id = (SELECT auth.uid())) WITH CHECK (seller_id = (SELECT auth.uid()));
CREATE POLICY pages_select ON pages FOR SELECT TO authenticated USING (true);
CREATE POLICY pages_write ON pages FOR ALL TO authenticated
  USING (owner_id = (SELECT auth.uid())) WITH CHECK (owner_id = (SELECT auth.uid()));
CREATE POLICY page_follows_select ON page_follows FOR SELECT TO authenticated USING (true);
CREATE POLICY page_follows_write ON page_follows FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY events_select ON events FOR SELECT TO authenticated USING (true);
CREATE POLICY events_write ON events FOR ALL TO authenticated
  USING (host_id = (SELECT auth.uid())) WITH CHECK (host_id = (SELECT auth.uid()));
CREATE POLICY event_responses_select ON event_responses FOR SELECT TO authenticated USING (true);
CREATE POLICY event_responses_write ON event_responses FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

-- ─── 6. Grants ──────────────────────────────────────────────────────────
-- Signed-out visitors (anon) can't read anything.
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

-- users: never expose password_hash / google_id / token_version
REVOKE ALL ON users FROM authenticated;
GRANT SELECT (id, first_name, last_name, avatar_url, cover_url, bio, city, job, hometown, education,
              relationship, birthday, onboarded, last_active_at, created_at) ON users TO authenticated;
GRANT UPDATE (first_name, last_name, avatar_url, cover_url, bio, city, job, hometown, education,
              relationship, birthday) ON users TO authenticated;

-- counters are trigger-maintained: clients may not write them
REVOKE UPDATE ON posts FROM authenticated;
GRANT UPDATE (content, media_urls, media_type, feeling, location, privacy, updated_at) ON posts TO authenticated;

REVOKE UPDATE ON messages FROM authenticated;
GRANT UPDATE (is_read) ON messages TO authenticated;

REVOKE INSERT, UPDATE ON notifications FROM authenticated;
GRANT UPDATE (is_read) ON notifications TO authenticated;

REVOKE ALL ON password_reset_tokens FROM authenticated;
REVOKE ALL ON _prisma_migrations FROM authenticated;

-- ─── 7. Expired stories ─────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION app_private.delete_expired_stories() RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  DELETE FROM stories WHERE expires_at <= now();
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION app_private.delete_expired_stories() FROM PUBLIC, authenticated;

-- On Supabase (pg_cron available) delete expired stories every 10 minutes.
-- Elsewhere the app cleans up on read and via /api/cron/cleanup.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
    PERFORM cron.schedule('socialhub-delete-expired-stories', '*/10 * * * *', 'SELECT app_private.delete_expired_stories()');
  END IF;
EXCEPTION WHEN others THEN
  RAISE NOTICE 'pg_cron not scheduled (%). Expired stories are still removed by the app.', SQLERRM;
END $$;
