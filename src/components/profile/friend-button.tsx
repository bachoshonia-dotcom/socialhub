"use client";
import { useState } from "react";
import { Check, UserCheck, UserMinus, UserPlus, UserX } from "lucide-react";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { api, friendAction, type FriendAction } from "@/lib/utils";

export type FriendStatus = "SELF" | "FRIENDS" | "REQUEST_SENT" | "REQUEST_RECEIVED" | "NONE";

/** Add / Cancel / Accept / Decline / Unfriend in one button. */
export function FriendButton({ userId, status: initial, onChange, size, className }: { userId: string; status: FriendStatus; onChange?: (s: FriendStatus) => void; size?: ButtonProps["size"]; className?: string }) {
  const [status, setStatus] = useState<FriendStatus>(initial);
  const [busy, setBusy] = useState(false);

  async function run(action: FriendAction, next: FriendStatus, msg?: string) {
    setBusy(true);
    try {
      await friendAction(action, userId);
      setStatus(next);
      onChange?.(next);
      if (msg) toast.success(msg);
    } catch (e) {
      toast.error((e as Error).message);
    }
    setBusy(false);
  }

  if (status === "SELF") return null;
  if (status === "NONE")
    return <Button size={size} className={className} disabled={busy} onClick={() => run("add", "REQUEST_SENT", "Friend request sent")}><UserPlus />Add friend</Button>;
  if (status === "REQUEST_SENT")
    return <Button size={size} variant="secondary" className={className} disabled={busy} onClick={() => run("cancel", "NONE")}><UserX />Cancel request</Button>;
  if (status === "REQUEST_RECEIVED")
    return (
      <div className="flex gap-2">
        <Button size={size} className={className} disabled={busy} onClick={() => run("accept", "FRIENDS", "You are now friends")}><Check />Confirm</Button>
        <Button size={size} variant="secondary" className={className} disabled={busy} onClick={() => run("decline", "NONE")}>Delete</Button>
      </div>
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size={size} variant="secondary" className={className} disabled={busy}><UserCheck />Friends</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem onSelect={() => { if (confirm("Remove this friend?")) run("unfriend", "NONE", "Friend removed"); }}><UserMinus />Unfriend</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
