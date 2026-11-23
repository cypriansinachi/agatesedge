"use client";

import { Send } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface ThreadMessage {
  id: string;
  body: string;
  createdAt: Date;
  author: { id: string; name: string };
}

/** Conversation between a customer and a provider about one request. */
export function MessageThread({
  messages,
  currentUserId,
  requestId,
  action,
  canPost,
  emptyText,
  otherPartyName,
}: {
  messages: ThreadMessage[];
  currentUserId: string;
  requestId: string;
  action: (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
  canPost: boolean;
  emptyText: string;
  otherPartyName: string;
}) {
  return (
    <div className="space-y-4">
      {messages.length === 0 ? (
        <p className="text-muted-foreground text-sm">{emptyText}</p>
      ) : (
        <ol className="space-y-3" aria-label="Messages">
          {messages.map((m) => {
            const mine = m.author.id === currentUserId;
            return (
              <li key={m.id} className={cn("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-line",
                    mine ? "bg-primary text-primary-foreground" : "bg-muted",
                  )}
                >
                  {m.body}
                </div>
                <p className="text-muted-foreground text-xs">
                  {mine ? "You" : m.author.name} · {formatDateTime(m.createdAt)}
                </p>
              </li>
            );
          })}
        </ol>
      )}
      {canPost ? (
        <ActionForm action={action} resetOnSuccess successToast={false} className="flex items-end gap-2">
          <input type="hidden" name="requestId" value={requestId} />
          <label htmlFor="message-body" className="sr-only">
            Message to {otherPartyName}
          </label>
          <Textarea
            id="message-body"
            name="body"
            rows={2}
            required
            maxLength={2000}
            placeholder={`Write to ${otherPartyName}…`}
            className="min-h-10 flex-1 resize-y"
          />
          <SubmitButton size="icon" className="size-10" aria-label="Send message" pendingText="…">
            <Send className="size-4" />
          </SubmitButton>
        </ActionForm>
      ) : (
        <p className="text-muted-foreground border-t pt-3 text-xs">This request is closed, so the conversation is read-only.</p>
      )}
    </div>
  );
}
