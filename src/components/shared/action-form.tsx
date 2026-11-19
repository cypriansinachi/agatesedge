"use client";

import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useActionState, useCallback, useContext, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/errors";
import { cn } from "@/lib/utils";

type Action<T> = (prev: ActionResult<T>, formData: FormData) => Promise<ActionResult<T>>;

const FormStateContext = createContext<ActionResult<unknown> | null>(null);

interface ActionFormProps<T> extends Omit<React.ComponentProps<"form">, "action"> {
  action: Action<T>;
  children: ReactNode;
  /** Show a toast for success messages (errors always toast). */
  successToast?: boolean;
  resetOnSuccess?: boolean;
  onSuccess?: (data: T | undefined) => void;
  redirectTo?: string;
}

/**
 * Form bound to a Server Action via useActionState. Shows toasts and exposes
 * field errors to <FieldError> children.
 */
export function ActionForm<T = undefined>({
  action,
  children,
  successToast = true,
  resetOnSuccess = false,
  onSuccess,
  redirectTo,
  className,
  ...props
}: ActionFormProps<T>) {
  // Toasts are raised as soon as the action resolves (not in an effect): the
  // action's refresh() may re-render the page without this form (e.g. an
  // approved row leaves the list), and an effect would never run.
  const actionWithToast = useCallback(
    async (prev: ActionResult<T>, formData: FormData) => {
      const result = await action(prev, formData);
      if (!result.ok) toast.error(result.error);
      else if (result.message && successToast) toast.success(result.message);
      return result;
    },
    [action, successToast],
  );
  const [state, formAction] = useActionState<ActionResult<T>, FormData>(actionWithToast, { ok: true });
  const formRef = useRef<HTMLFormElement>(null);
  const lastState = useRef(state);
  const router = useRouter();

  useEffect(() => {
    if (state === lastState.current) return;
    lastState.current = state;
    if (!state.ok) return;
    if (resetOnSuccess) formRef.current?.reset();
    onSuccess?.(state.data);
    if (redirectTo) router.push(redirectTo);
  }, [state, resetOnSuccess, onSuccess, redirectTo, router]);

  return (
    <FormStateContext value={state as ActionResult<unknown>}>
      <form ref={formRef} action={formAction} className={className} {...props}>
        {children}
      </form>
    </FormStateContext>
  );
}

export function FieldError({ name, className }: { name: string; className?: string }) {
  const state = useContext(FormStateContext);
  const errors = state && !state.ok ? state.fieldErrors?.[name] : undefined;
  if (!errors?.length) return null;
  return <p className={cn("text-destructive text-xs", className)}>{errors[0]}</p>;
}

export function SubmitButton({
  children,
  pendingText,
  ...props
}: React.ComponentProps<typeof Button> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending || props.disabled} {...props}>
      {pending ? (pendingText ?? "Please wait…") : children}
    </Button>
  );
}
