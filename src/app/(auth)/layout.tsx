import { Logo } from "@/components/shared/misc";
import { ThemeToggle } from "@/components/shared/theme";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="from-primary/10 to-background relative flex min-h-screen flex-col items-center justify-center bg-gradient-to-b px-4 py-10">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <Logo className="mb-6" />
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}
