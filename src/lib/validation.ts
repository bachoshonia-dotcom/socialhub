import { z } from "zod";
import { MAX_VOICE_SECONDS } from "./media-limits";
import { REACTIONS } from "./constants";

// ─── primitives ───
export const uuid = z.string().uuid("Invalid id");
const trimmed = (max: number) => z.string().trim().max(max);
const url = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v.startsWith("/uploads/") || /^https:\/\//.test(v), "Must be an https URL");
const optionalText = (max: number) => trimmed(max).optional().nullable().transform((v) => (v ? v : null));

export const reactionType = z.enum(REACTIONS.map((r) => r.type) as [string, ...string[]]);
export const privacy = z.enum(["public", "friends", "only_me"]);

// ─── auth ───
export const password = z.string().min(8, "Password must be at least 8 characters").max(72, "Password is too long");
export const registerSchema = z.object({
  firstName: trimmed(50).min(1, "First name is required"),
  lastName: trimmed(50).min(1, "Last name is required"),
  email: z.string().trim().toLowerCase().email("Invalid email address").max(254),
  password,
});
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email address"),
  password: z.string().min(1, "Password is required").max(72),
});
export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email() });
export const resetSchema = z.object({ token: z.string().min(32).max(128), password });

// ─── profile ───
export const profileSchema = z
  .object({
    firstName: trimmed(50).min(1),
    lastName: trimmed(50).min(1),
    avatarUrl: url.nullable(),
    coverUrl: url.nullable(),
    bio: optionalText(300),
    city: optionalText(100),
    hometown: optionalText(100),
    job: optionalText(150),
    education: optionalText(150),
    relationship: optionalText(50),
    birthday: z.string().date().nullable().or(z.literal("").transform(() => null)),
    onboarded: z.literal(true),
  })
  .partial();

// ─── posts ───
export const createPostSchema = z
  .object({
    content: trimmed(10000).default(""),
    mediaUrls: z.array(url).max(20).default([]),
    feeling: optionalText(60),
    location: optionalText(120),
    privacy: privacy.default("public"),
    groupId: uuid.optional().nullable(),
    pageId: uuid.optional().nullable(),
    sharedPostId: uuid.optional().nullable(),
    taggedIds: z.array(uuid).max(50).default([]),
  })
  .refine((p) => p.content || p.mediaUrls.length || p.sharedPostId, { message: "Post can't be empty" });

export const updatePostSchema = z.object({
  content: trimmed(10000).optional(),
  mediaUrls: z.array(url).max(20).optional(),
  feeling: optionalText(60),
  location: optionalText(120),
  privacy: privacy.optional(),
});

export const feedQuery = z.object({
  cursor: uuid.optional(),
  limit: z.coerce.number().int().min(1).max(30).default(10),
  userId: uuid.optional(),
  groupId: uuid.optional(),
  pageId: uuid.optional(),
  type: z.enum(["feed", "saved", "reels", "memories", "photos", "videos", "groups"]).default("feed"),
});

export const likeSchema = z.object({ reactionType: reactionType.default("LIKE") });
export const commentSchema = z.object({
  content: trimmed(5000).min(1, "Comment can't be empty"),
  parentId: uuid.optional().nullable(),
});
export const postActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save") }),
  z.object({ action: z.literal("hide") }),
  z.object({ action: z.literal("report"), reason: trimmed(100).min(1) }),
]);

// ─── friends ───
export const userIdBody = z.object({ userId: uuid });
export const friendsListQuery = z.object({ tab: z.enum(["all", "received", "sent", "suggestions", "blocked"]).default("all") });

// ─── stories ───
export const storySchema = z
  .object({
    mediaUrl: url.optional().nullable(),
    text: optionalText(200),
    textColor: z.string().regex(/^#[0-9a-f]{6}$/i).default("#ffffff"),
    bgColor: z.string().max(80).regex(/^(#[0-9a-f]{6}|linear-gradient\([#0-9a-z, ]+\))$/i).default("#1877F2"),
    filter: z.enum(["none", "grayscale", "sepia", "warm", "cool", "vivid", "fade"]).default("none"),
  })
  .refine((s) => s.mediaUrl || s.text, { message: "Add a photo or some text" });
export const storyActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("view") }),
  z.object({ action: z.literal("like") }),
  z.object({ action: z.literal("reply"), message: trimmed(1000).min(1) }),
]);

// ─── messages ───
export const sendMessageSchema = z
  .object({
    conversationId: uuid.optional(),
    recipientId: uuid.optional(),
    content: trimmed(5000).default(""),
    imageUrl: url.optional().nullable(),
    audioUrl: url.optional().nullable(),
    audioDuration: z.number().int().min(0).max(MAX_VOICE_SECONDS).optional().nullable(),
    clientId: z.string().max(64).optional(),
  })
  .refine((m) => m.conversationId || m.recipientId, { message: "conversationId or recipientId is required" })
  .refine((m) => m.content || m.imageUrl || m.audioUrl, { message: "Message can't be empty" });
export const startCallSchema = z.object({ conversationId: uuid, video: z.boolean().default(false) });
export const messagesQuery = z.object({
  conversationId: uuid,
  before: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
export const createConversationSchema = z.union([
  z.object({ userId: uuid }),
  z.object({ userIds: z.array(uuid).min(2).max(50), name: optionalText(80) }),
]);

// ─── notifications ───
export const markNotificationsSchema = z.object({ ids: z.array(uuid).max(200).optional() }); // omit = all

// ─── groups ───
export const groupSchema = z.object({
  name: trimmed(100).min(1, "Group name is required"),
  description: trimmed(2000).default(""),
  privacy: z.enum(["public", "private"]).default("public"),
  coverUrl: url.optional().nullable(),
});
export const groupMembershipSchema = z.object({
  action: z.enum(["join", "leave", "approve", "reject", "promote", "demote", "remove"]),
  userId: uuid.optional(),
});

// ─── marketplace / pages / events ───
export const listingSchema = z.object({
  title: trimmed(120).min(1, "Title is required"),
  description: trimmed(5000).default(""),
  price: z.coerce.number().min(0).max(100_000_000),
  category: trimmed(50).min(1),
  condition: trimmed(40).default("Used - Good"),
  location: trimmed(120).default(""),
  mediaUrls: z.array(url).max(10).default([]),
});
export const pageSchema = z.object({
  name: trimmed(100).min(1, "Page name is required"),
  category: trimmed(50).min(1),
  description: trimmed(2000).default(""),
  avatarUrl: url.optional().nullable(),
  coverUrl: url.optional().nullable(),
});
export const eventSchema = z.object({
  title: trimmed(120).min(1, "Title is required"),
  description: trimmed(5000).default(""),
  location: trimmed(200).default(""),
  coverUrl: url.optional().nullable(),
  startsAt: z.string().datetime({ offset: true }),
});

// ───────────── Mobile push ─────────────
const expoPushToken = z.string().max(200).regex(/^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/, "Invalid Expo push token");
export const pushTokenSchema = z.object({ token: expoPushToken, platform: z.enum(["ios", "android", "web"]) });
export const pushTokenDeleteSchema = z.object({ token: expoPushToken });

// ───────────── Admin ─────────────
export const adminUserActionSchema = z.object({ action: z.enum(["ban", "unban", "make_admin", "remove_admin"]) });
export const adminReportActionSchema = z.object({ action: z.enum(["dismiss", "remove_post"]) });
export const adminListQuery = z.object({
  q: z.string().trim().max(100).optional(),
  cursor: z.string().uuid().optional(),
  status: z.enum(["open", "resolved", "dismissed", "all"]).optional(),
});
