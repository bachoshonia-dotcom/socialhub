import { prisma } from "@/lib/prisma";
import { route, body, uuidParam } from "@/lib/api";
import { postActionSchema } from "@/lib/validation";
import { assertCanViewPost } from "@/lib/privacy";

/** POST { action: "save" } (toggle) | { action: "hide" } | { action: "report", reason } */
export const POST = route<{ id: string }>(async ({ req, params, userId }) => {
  const post = await assertCanViewPost(userId, uuidParam(params.id));
  const b = await body(req, postActionSchema);
  const key = { userId, postId: post.id };
  switch (b.action) {
    case "save": {
      const existing = await prisma.savedPost.findUnique({ where: { userId_postId: key } });
      if (existing) await prisma.savedPost.delete({ where: { userId_postId: key } });
      else await prisma.savedPost.create({ data: key });
      return { saved: !existing };
    }
    case "hide":
      await prisma.hiddenPost.upsert({ where: { userId_postId: key }, create: key, update: {} });
      return { ok: true };
    case "report":
    {
      const { content } = await prisma.post.findUniqueOrThrow({ where: { id: post.id }, select: { content: true } });
      // one open report per user & post; the excerpt keeps the history readable after a removal
      const open = await prisma.report.findFirst({ where: { ...key, status: "open" }, select: { id: true } });
      if (!open) await prisma.report.create({ data: { ...key, reason: b.reason, postExcerpt: content.slice(0, 200) } });
    }
      await prisma.hiddenPost.upsert({ where: { userId_postId: key }, create: key, update: {} });
      return { ok: true };
  }
});
