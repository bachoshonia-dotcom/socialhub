"use client";
import { Smile } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EMOJIS } from "@/lib/constants";

export function EmojiPicker({ onPick }: { onPick: (e: string) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full p-1.5 text-brand hover:bg-secondary" aria-label="Emoji"><Smile className="h-5 w-5" /></DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end" className="grid w-64 grid-cols-6 gap-1 p-2">
        {EMOJIS.map((e) => (
          <button key={e} onClick={() => onPick(e)} className="rounded-lg p-1 text-2xl hover:bg-secondary">{e}</button>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
