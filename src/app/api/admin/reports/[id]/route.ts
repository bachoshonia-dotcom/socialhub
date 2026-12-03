import { prisma } from "@/lib/prisma";
import { route, body, uuidParam, badRequest } from "@/lib/api";
import { requireAdmin, removePostAsAdmin } from "@/lib/admin";
import { adminReportActionSchema } from "@/lib/validation";

/** PATCH { action: dismiss | remove_post } */
export const PATCH = route<{ id: string }>(async ({ req, params, userId }) => {
  const admin = await requireAdmin(userId);
  const id = uuidParam(params.id);
  const { action } = await body(req, adminReportActionSchema);
  const report = await prisma.report.findUniqueOrThrow({ where: { id }, select: { postId: true, status: true } });
  if (action === "dismiss") {
    await prisma.report.update({ where: { id }, data: { status: "dismissed", resolvedAt: new Date(), resolvedById: admin } });
  } else {
    if (!report.postId) throw badRequest("The post was already removed");
    await removePostAsAdmin(report.postId, admin);
  }
  return { ok: true };
});
