import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
      <ShieldAlert className="text-destructive size-12" />
      <h1 className="text-2xl font-semibold">Access denied</h1>
      <p className="text-muted-foreground max-w-md">
        Your account doesn&apos;t have permission to view this page. If you think this is a mistake, sign in with a different account.
      </p>
      <div className="flex gap-2">
        <Button asChild variant="outline">
          <Link href="/">Go to store</Link>
        </Button>
        <Button asChild>
          <Link href="/sign-in">Switch account</Link>
        </Button>
      </div>
    </div>
  );
}
