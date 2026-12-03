-- INSERT ... RETURNING (e.g. supabase-js `.insert().select()`) checks the new row against the SELECT
-- policy. can_view_post(id) looks the row up by id and can't see a row inserted by the same statement,
-- so authors were refused their own new post. Check ownership on the row itself first.
DROP POLICY IF EXISTS posts_select ON posts;
CREATE POLICY posts_select ON posts FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR app_private.can_view_post(id, (SELECT auth.uid())));
