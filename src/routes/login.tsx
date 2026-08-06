import { createFileRoute, Link } from "@tanstack/react-router";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  return (
    <main className="grid min-h-[calc(100dvh-var(--grok-banner-h,0px))] place-items-center bg-bg px-6 py-12">
      <div className="panel w-full max-w-sm space-y-4 p-6">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
            Dynamic QEC Lab
          </p>
          <h1 className="text-xl font-semibold text-fg">Sign in</h1>
          <p className="text-sm text-fg-muted">
            Optional — the lab runs without an account. Sign in to save future
            experiment presets when deployed.
          </p>
        </div>
        {authEnabled ? (
          <div className="space-y-2">
            {GROK_PROVIDERS.map((p) => (
              <button
                key={p.providerId}
                type="button"
                onClick={() => signIn(p.providerId, { callbackURL: "/" })}
                className="w-full rounded-md border border-border bg-bg-elevated px-4 py-2.5 text-sm font-medium text-fg hover:border-border-strong"
              >
                Continue with {p.label}
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-fg-subtle">Sign-in is disabled.</p>
        )}
        <Link
          to="/"
          className="block text-center text-sm text-accent hover:underline"
        >
          Back to lab
        </Link>
      </div>
    </main>
  );
}
