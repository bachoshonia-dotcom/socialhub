"use client";
import { MessageThread } from "@/components/chat/message-thread";

export default function ConversationPage({ params }: { params: { id: string } }) {
  return <MessageThread key={params.id} conversationId={params.id} backHref="/messages" />;
}
