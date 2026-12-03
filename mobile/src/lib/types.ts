// Mirrors the web app's src/types (API response shapes).
export type UserLite = { id: string; name: string; avatarUrl: string | null; firstName?: string; lastName?: string; lastActiveAt?: string | null };
export type Privacy = "public" | "friends" | "only_me";

export type Me = UserLite & { firstName: string; lastName: string; email: string; coverUrl: string | null; bio: string | null; city: string | null; onboarded: boolean; isAdmin?: boolean; hasPassword?: boolean };

export type Post = {
  id: string; userId: string; content: string; images: string[]; video: string | null; feeling: string | null; location: string | null;
  privacy: Privacy; createdAt: string; author: UserLite; group: { id: string; name: string } | null; page: { id: string; name: string; avatarUrl: string | null } | null;
  reactionCounts: Record<string, number>; reactionTotal: number; myReaction: string | null; commentCount: number; shareCount: number; saved?: boolean;
  sharedPost: Omit<Post, "sharedPost"> | null;
};
export type Page<T> = { items: T[]; nextCursor: string | null };

export type Comment = { id: string; content: string; createdAt: string; parentId: string | null; author: UserLite; likeCount: number; likedByMe: boolean; replies: Comment[] };

export type StoryItem = { id: string; mediaUrl: string | null; text: string | null; textColor: string; bgColor: string; filter: string; createdAt: string; viewed: boolean; liked: boolean; viewCount?: number };
export type StoryGroup = { user: UserLite; stories: StoryItem[]; allViewed: boolean };

export type Notification = { id: string; type: string; text: string | null; link: string | null; postId: string | null; isRead: boolean; createdAt: string; actor: UserLite };

export type FriendUser = UserLite & { mutualCount: number; city?: string | null };
export type Relationship = "SELF" | "NONE" | "FRIENDS" | "REQUEST_SENT" | "REQUEST_RECEIVED";
export type Profile = Me & {
  hometown: string | null; job: string | null; education: string | null; friendship: Relationship; following: boolean; blocked?: boolean;
  friendCount: number; mutualCount: number; friendsPreview: UserLite[]; photos: { src: string; postId: string }[];
};

export type Group = { id: string; name: string; description: string; privacy: "public" | "private"; coverUrl: string | null; memberCount: number; membership: { role: string; status: string } | null };

export type CallLog = { id: string; video: boolean; status: string; callerId: string; answeredAt: string | null; endedAt: string | null };
export type Message = {
  id: string; content: string; imageUrl: string | null; senderId: string; isRead: boolean; createdAt: string; sender: UserLite; clientId?: string;
  audioUrl?: string | null; audioDuration?: number | null; call?: CallLog | null;
};
/** A call as the API returns it (`peer` = the other person from my point of view). */
export type CallInfo = {
  id: string; conversationId: string; video: boolean; status: string; createdAt: string; answeredAt: string | null;
  caller: UserLite; peer: UserLite; ringTimeoutMs: number;
};
export type CallJoin = { url: string; token: string };
export type Conversation = {
  id: string; isGroup: boolean; name: string; imageUrl: string | null; participants: UserLite[];
  lastMessage: { id: string; content: string; imageUrl: string | null; audioUrl?: string | null; senderId: string; createdAt: string } | null; unread: boolean; updatedAt: string;
};
