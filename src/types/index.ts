export type UserLite = { id: string; name: string; avatarUrl: string | null; firstName?: string; lastName?: string; lastActiveAt?: string };

export type Privacy = "public" | "friends" | "only_me";

export type BasePost = {
  id: string;
  userId: string;
  content: string;
  mediaUrls: string[];
  mediaType: "text" | "image" | "video";
  /** derived from mediaUrls/mediaType by the API */
  images: string[];
  video: string | null;
  feeling: string | null;
  location: string | null;
  privacy: Privacy;
  groupId: string | null;
  pageId: string | null;
  sharedPostId: string | null;
  createdAt: string;
  updatedAt: string;
  author: UserLite;
  group: { id: string; name: string; privacy: string } | null;
  page: { id: string; name: string; avatarUrl: string | null } | null;
  tags: { user: { id: string; name: string } }[];
  reactionCounts: Record<string, number>;
  reactionTotal: number;
  reactorNames: string[];
  myReaction: string | null;
  commentCount: number;
  shareCount: number;
};
export type Post = BasePost & { saved: boolean; sharedPost: BasePost | null };

export type Comment = {
  id: string;
  content: string;
  createdAt: string;
  parentId: string | null;
  postId: string;
  author: UserLite;
  likeCount: number;
  likedByMe: boolean;
  replies: Comment[];
};

export type Me = {
  id: string; name: string; firstName: string; lastName: string; email: string; avatarUrl: string | null;
  coverUrl: string | null; bio: string | null; city: string | null; hometown: string | null; job: string | null;
  education: string | null; relationship: string | null; birthday: string | null; onboarded: boolean; hasPassword: boolean; isAdmin?: boolean;
};

export type StoryItem = {
  id: string; mediaUrl: string | null; text: string | null; textColor: string; bgColor: string; filter: string;
  createdAt: string; expiresAt: string; viewed: boolean; liked: boolean; viewCount?: number;
};
export type StoryGroup = { user: UserLite; stories: StoryItem[]; allViewed: boolean };

export type FriendUser = UserLite & { city?: string | null; job?: string | null; mutualCount: number; birthday?: string | null };

export type Group = {
  id: string; name: string; description: string; privacy: "public" | "private"; coverUrl: string | null; ownerId: string;
  createdAt: string; memberCount: number; postCount?: number; membership: { role: string; status: string } | null;
};

export type ConversationSummary = {
  id: string; isGroup: boolean; name: string; imageUrl: string | null; participants: UserLite[];
  lastMessage: { id: string; content: string; imageUrl: string | null; audioUrl?: string | null; senderId: string; isRead: boolean; createdAt: string; sender: { id: string; name: string } } | null;
  unread: boolean; updatedAt: string;
};

export type CallLog = { id: string; video: boolean; status: string; callerId: string; answeredAt: string | null; endedAt: string | null };
export type Message = {
  id: string; content: string; imageUrl: string | null; senderId: string; isRead: boolean; createdAt: string; sender: UserLite;
  audioUrl?: string | null; audioDuration?: number | null; call?: CallLog | null;
};

/** A call as the API returns it (`peer` is the other person from the viewer's point of view). */
export type CallInfo = {
  id: string; conversationId: string; video: boolean; status: string; createdAt: string; answeredAt: string | null;
  caller: UserLite; peer: UserLite; ringTimeoutMs: number;
};
export type CallJoin = { url: string; token: string };

export type ConversationDetail = {
  id: string; isGroup: boolean; name: string; imageUrl: string | null; participants: UserLite[];
  messages: Message[]; nextBefore: string | null; typing: string[]; seenMessageId: string | null; seenBy: UserLite[];
};

export type Notification = {
  id: string; type: string; text: string | null; link: string | null; postId: string | null; isRead: boolean; createdAt: string; actor: UserLite;
};

export type Listing = {
  id: string; title: string; description: string; price: number; category: string; condition: string; location: string;
  mediaUrls: string[]; sold: boolean; createdAt: string; sellerId: string; seller: UserLite & { city?: string | null; createdAt?: string };
};
