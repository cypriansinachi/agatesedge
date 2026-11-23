"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { ActionForm, FieldError, SubmitButton } from "@/components/shared/action-form";
import { FormField } from "@/components/shared/form-field";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { reviewServiceAction } from "@/server/actions/services";

export function ServiceReviewForm({ requestId, providerName }: { requestId: string; providerName: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  return (
    <ActionForm action={reviewServiceAction} className="space-y-4">
      <input type="hidden" name="requestId" value={requestId} />
      <input type="hidden" name="rating" value={rating || ""} />
      <div className="space-y-1.5">
        <p className="text-sm font-medium">How did {providerName} do?</p>
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" aria-label={`${i} star${i > 1 ? "s" : ""}`} onMouseEnter={() => setHover(i)} onClick={() => setRating(i)}>
              <Star className={cn("size-7", i <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
            </button>
          ))}
        </div>
        <FieldError name="rating" />
      </div>
      <FormField name="comment" label="Your review" required>
        <Textarea
          id="comment"
          name="comment"
          rows={3}
          minLength={10}
          maxLength={1000}
          required
          placeholder="Were they on time? Was the work neat and safe? Would you hire them again?"
        />
      </FormField>
      <SubmitButton pendingText="Posting…">Post review</SubmitButton>
    </ActionForm>
  );
}
