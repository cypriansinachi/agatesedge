"use client";

import { Trash2 } from "lucide-react";
import { NativeSelect } from "@/components/shared/form-field";
import { removeCartItemAction, updateCartItemAction } from "@/server/actions/shop";
import { ActionForm, SubmitButton } from "../shared/action-form";

export function CartQuantity({ itemId, quantity, max }: { itemId: string; quantity: number; max: number }) {
  const limit = Math.max(1, Math.min(10, max));
  return (
    <ActionForm action={updateCartItemAction} successToast={false}>
      <input type="hidden" name="itemId" value={itemId} />
      <NativeSelect
        name="quantity"
        aria-label="Quantity"
        defaultValue={Math.min(quantity, limit)}
        className="h-8 w-16"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
      >
        {Array.from({ length: limit }, (_, i) => i + 1).map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </NativeSelect>
    </ActionForm>
  );
}

export function RemoveCartItem({ itemId }: { itemId: string }) {
  return (
    <ActionForm action={removeCartItemAction}>
      <input type="hidden" name="itemId" value={itemId} />
      <SubmitButton variant="ghost" size="sm" className="text-muted-foreground" pendingText="Removing…">
        <Trash2 /> Remove
      </SubmitButton>
    </ActionForm>
  );
}
