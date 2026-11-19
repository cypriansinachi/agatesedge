"use client";

import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { ActionForm, FieldError, SubmitButton } from "./action-form";

type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;
type ButtonProps = Pick<React.ComponentProps<typeof Button>, "variant" | "size" | "className">;

function HiddenFields({ fields }: { fields: Record<string, string> }) {
  return (
    <>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
    </>
  );
}

/**
 * One-click Server Action button. With `confirm`, asks for confirmation first.
 *   <ActionButton action={approveVendorAction} fields={{ id }}>Approve</ActionButton>
 */
export function ActionButton({
  action,
  fields = {},
  children,
  pendingText,
  confirm,
  ...buttonProps
}: ButtonProps & {
  action: Action;
  fields?: Record<string, string>;
  children: ReactNode;
  pendingText?: string;
  confirm?: { title: string; description?: string; confirmLabel?: string };
}) {
  const [open, setOpen] = useState(false);

  if (!confirm) {
    return (
      <ActionForm action={action}>
        <HiddenFields fields={fields} />
        <SubmitButton pendingText={pendingText} {...buttonProps}>
          {children}
        </SubmitButton>
      </ActionForm>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" {...buttonProps}>
          {children}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{confirm.title}</DialogTitle>
          {confirm.description && <DialogDescription>{confirm.description}</DialogDescription>}
        </DialogHeader>
        <ActionForm action={action} onSuccess={() => setOpen(false)}>
          <HiddenFields fields={fields} />
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton variant={buttonProps.variant === "destructive" ? "destructive" : "default"} pendingText={pendingText}>
              {confirm.confirmLabel ?? "Confirm"}
            </SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Button that opens a dialog asking for a reason (reject / suspend / cancel).
 * Submits `reason` plus the given hidden fields.
 */
export function ReasonDialogButton({
  action,
  fields,
  title,
  description,
  confirmLabel = "Submit",
  reasonLabel = "Reason",
  placeholder,
  children,
  ...buttonProps
}: ButtonProps & {
  action: Action;
  fields: Record<string, string>;
  title: string;
  description?: string;
  confirmLabel?: string;
  reasonLabel?: string;
  placeholder?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" {...buttonProps}>
          {children}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <ActionForm action={action} onSuccess={() => setOpen(false)} className="space-y-4">
          <HiddenFields fields={fields} />
          <div className="grid gap-1.5">
            <Label htmlFor="reason">{reasonLabel}</Label>
            <Textarea id="reason" name="reason" required minLength={5} placeholder={placeholder} rows={3} />
            <FieldError name="reason" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton variant={buttonProps.variant === "destructive" ? "destructive" : "default"}>{confirmLabel}</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}

/** Generic dialog wrapping an arbitrary ActionForm body (e.g. "Mark as shipped"). */
export function FormDialogButton({
  action,
  title,
  description,
  trigger,
  children,
  submitLabel = "Save",
  contentClassName,
  ...buttonProps
}: ButtonProps & {
  action: Action;
  title: string;
  description?: string;
  trigger: ReactNode;
  children: ReactNode;
  submitLabel?: string;
  /** Extra classes for the dialog panel, e.g. "sm:max-w-2xl". */
  contentClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" {...buttonProps}>
          {trigger}
        </Button>
      </DialogTrigger>
      <DialogContent className={cn("max-h-[90vh] overflow-y-auto", contentClassName)}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <ActionForm action={action} onSuccess={() => setOpen(false)} className="space-y-4">
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <SubmitButton>{submitLabel}</SubmitButton>
          </DialogFooter>
        </ActionForm>
      </DialogContent>
    </Dialog>
  );
}
