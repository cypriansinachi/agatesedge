"use client";

import { Star } from "lucide-react";
import { useState } from "react";
import { FieldError } from "@/components/shared/action-form";
import { FormField } from "@/components/shared/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export function ReviewFormFields({ orderItemId }: { orderItemId: string }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  return (
    <div className="space-y-4">
      <input type="hidden" name="orderItemId" value={orderItemId} />
      <input type="hidden" name="rating" value={rating || ""} />
      <div className="space-y-1.5">
        <p className="text-sm font-medium">Your rating</p>
        <div className="flex gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              aria-label={`${i} star${i > 1 ? "s" : ""}`}
              onMouseEnter={() => setHover(i)}
              onClick={() => setRating(i)}
            >
              <Star className={cn("size-7", i <= (hover || rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")} />
            </button>
          ))}
        </div>
        <FieldError name="rating" />
      </div>
      <FormField name="title" label="Headline (optional)">
        <Input id="title" name="title" maxLength={100} placeholder="Summarise your experience" />
      </FormField>
      <FormField name="comment" label="Your review" required>
        <Textarea id="comment" name="comment" rows={4} minLength={10} required placeholder="What did you like or dislike? How was delivery?" />
      </FormField>
    </div>
  );
}
