"use client";

import { Check } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/shared/action-form";
import { Input } from "@/components/ui/input";
import { updateStockAction } from "@/server/actions/vendor";

/** Inline stock quantity editor used on the inventory page. */
export function StockEditor({ productId, stockQty }: { productId: string; stockQty: number }) {
  return (
    <ActionForm action={updateStockAction} className="flex items-center justify-end gap-1.5">
      <input type="hidden" name="productId" value={productId} />
      <Input name="stockQty" type="number" min={0} defaultValue={stockQty} className="h-8 w-20 text-right tabular-nums" aria-label="Stock quantity" />
      <SubmitButton size="icon-sm" variant="outline" aria-label="Save stock" pendingText="…">
        <Check />
      </SubmitButton>
    </ActionForm>
  );
}
