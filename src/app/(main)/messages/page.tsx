import type { Metadata } from "next";

export const metadata: Metadata = { title: "Messages" };

import { MessageCircle } from "lucide-react";

export default function MessagesIndex() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 text-muted-foreground">
      <MessageCircle className="h-16 w-16" />
      <p className="text-lg font-semibold">Select a chat or start a new conversation</p>
    </div>
  );
}
