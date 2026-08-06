import { Link } from "@tanstack/react-router";
import { Atom, FlaskConical } from "lucide-react";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { cn } from "@/lib/utils";

export function SuiteNav({
  badge,
  subtitle = "Surface · Floquet · Geometry · Hyperbolic {5,4}",
}: {
  badge?: string;
  subtitle?: string;
}) {
  const { user, isPending } = useCurrentUserState();

  return (
    <header className="sticky top-[var(--grok-banner-h,0px)] z-40 border-b border-border/80 bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link to="/" className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-primary">
            <Atom className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold tracking-tight">
              QEC Evaluation Suite
            </div>
            <div className="hidden truncate text-[11px] text-muted sm:block">{subtitle}</div>
          </div>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            to="/lab"
            className="hidden items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-muted transition hover:border-primary/40 hover:text-primary sm:inline-flex"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            Dynamic lab
          </Link>
          {badge ? (
            <span className="chip chip-primary hidden sm:inline-flex">{badge}</span>
          ) : null}
          {isPending ? (
            <div className="h-8 w-16 animate-pulse rounded-full bg-surface-2" />
          ) : user ? (
            <SignedIn>
              <UserButton />
            </SignedIn>
          ) : (
            <SignedOut>
              <Link
                to="/login"
                className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-medium text-fg transition hover:border-primary/40 hover:text-primary"
              >
                Sign in
              </Link>
            </SignedOut>
          )}
        </div>
      </div>
    </header>
  );
}

export function SectionCard({
  eyebrow,
  title,
  description,
  badge,
  children,
  className,
  id,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  badge?: string;
  children?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn("panel overflow-hidden", className)}>
      <div className="flex flex-col gap-3 border-b border-border/80 px-4 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="min-w-0 space-y-1">
          {eyebrow ? (
            <div className="text-[11px] font-semibold tracking-[0.14em] text-primary uppercase">
              {eyebrow}
            </div>
          ) : null}
          <h2 className="text-lg font-semibold tracking-tight sm:text-xl">{title}</h2>
          {description ? (
            <p className="max-w-3xl text-sm leading-relaxed text-muted">{description}</p>
          ) : null}
        </div>
        {badge ? <span className="chip shrink-0">{badge}</span> : null}
      </div>
      <div className="p-4 sm:p-6">{children}</div>
    </section>
  );
}

export function NoteList({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5 text-xs leading-relaxed text-muted">
      {items.map((n) => (
        <li key={n} className="flex gap-2">
          <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-2" />
          <span>{n}</span>
        </li>
      ))}
    </ul>
  );
}
