import { useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Atom, Info } from "lucide-react";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { ControlPanel } from "@/components/qec/ControlPanel";
import { LatticeCanvas } from "@/components/qec/LatticeCanvas";
import { MetricsPanel } from "@/components/qec/MetricsPanel";
import { PhaseClock } from "@/components/qec/PhaseClock";
import { TheoryPanel } from "@/components/qec/TheoryPanel";
import { ThresholdChart } from "@/components/qec/ThresholdChart";
import { SurfaceBaselineChart } from "@/components/qec/SurfaceBaselineChart";
import { ComparisonChart } from "@/components/qec/ComparisonChart";
import { GeometryLabToggle } from "@/components/qec/GeometryLabToggle";
import { useLabStore } from "@/lib/qec/store";
import { FAMILY_LABELS } from "@/lib/qec/types";

export const Route = createFileRoute("/")({ component: Home });

function AuthSlot() {
  const { user, isPending } = useCurrentUserState();
  if (isPending) {
    return <div className="h-8 w-8 animate-pulse rounded-full bg-bg-subtle" />;
  }
  return user ? (
    <UserButton />
  ) : (
    <Link
      to="/login"
      className="rounded-md border border-border px-3 py-1.5 text-xs font-medium text-fg-muted hover:border-border-strong hover:text-fg"
    >
      Sign in
    </Link>
  );
}

function Home() {
  const lattice = useLabStore((s) => s.lattice);
  const lastShot = useLabStore((s) => s.lastShot);
  const activePhase = useLabStore((s) => s.activePhase);
  const family = useLabStore((s) => s.family);
  const hydrateClient = useLabStore((s) => s.hydrateClient);

  useEffect(() => {
    hydrateClient();
  }, [hydrateClient]);

  return (
    <div className="min-h-[calc(100dvh-var(--grok-banner-h,0px))] bg-bg text-fg">
      <header className="sticky top-[var(--grok-banner-h,0px)] z-20 border-b border-border/80 bg-bg/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-bg-elevated">
              <Atom className="size-4 text-accent" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold tracking-tight sm:text-base">
                QEC Evaluation Suite
              </h1>
              <p className="truncate text-[11px] text-fg-subtle sm:text-xs">
                Surface · Floquet · Geometry · Hyperbolic {"{5,4}"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <a
              href="#geometry-sandbox"
              className="hidden items-center gap-1.5 text-xs text-fg-muted hover:text-fg sm:inline-flex"
            >
              <Info className="size-3.5" />
              Geometry sandbox
            </a>
            <SignedOut>
              <AuthSlot />
            </SignedOut>
            <SignedIn>
              <AuthSlot />
            </SignedIn>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-8">
        <section className="mb-6 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <div className="panel lab-grid relative overflow-hidden p-5 sm:p-6">
            <div className="relative space-y-3">
              <p className="text-xs font-medium tracking-wide text-accent uppercase">
                Circuit-level QEC + geometry labs
              </p>
              <h2 className="max-w-xl text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
                Science core, geometry sandbox, hyperbolic pentagon path
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-fg-muted">
                Layer A: Stim surface + Floquet. Geometry sandbox tabs Layer B
                (composite 3-shape) vs Layer C (peer-reviewed {"{5,4}"} hyperbolic
                rates) without touching the gated QEC engine.
              </p>
              <ul className="flex flex-wrap gap-2 pt-1">
                {["Layer A gated", "B ↔ C toggle", "Poincaré {5,4}", "k/n → 1/10"].map(
                  (t) => (
                    <li
                      key={t}
                      className="rounded-full border border-border bg-bg/80 px-2.5 py-1 text-[11px] text-fg-muted"
                    >
                      {t}
                    </li>
                  ),
                )}
              </ul>
            </div>
          </div>
          <div className="panel flex flex-col justify-between gap-4 p-5">
            <div className="space-y-2">
              <p className="text-xs tracking-wide text-fg-subtle uppercase">
                Roadmap
              </p>
              <ul className="space-y-2 text-xs text-fg-muted">
                <li>
                  <span className="font-medium text-ok">Layer A done</span> —
                  surface + Floquet Stim
                </li>
                <li>
                  <span className="font-medium text-ok">Layer B + C UI</span> —
                  tabbed geometry sandbox
                </li>
                <li>
                  <span className="font-medium text-fg-subtle">Optional next</span>{" "}
                  — closed hyperbolic Stim if gates pass
                </li>
              </ul>
            </div>
            <div className="rounded-md border border-border bg-bg-elevated p-3 text-[11px] leading-relaxed text-fg-subtle">
              Explorer below ({FAMILY_LABELS[family]}, n={lattice.n}) is educational
              — Stim numbers remain the hiring-safe signal.
            </div>
          </div>
        </section>

        <section id="phase1" className="mb-6">
          <SurfaceBaselineChart />
        </section>

        <section id="phase2" className="mb-6">
          <ComparisonChart />
        </section>

        <section id="geometry-sandbox" className="mb-6">
          <GeometryLabToggle />
        </section>

        <section className="mb-3">
          <h2 className="text-sm font-semibold text-fg">
            Educational explorer{" "}
            <span className="font-normal text-fg-subtle">
              (in-browser · not circuit-level Stim)
            </span>
          </h2>
        </section>

        <section className="grid gap-4 lg:grid-cols-[280px_1fr] xl:grid-cols-[300px_1fr_300px]">
          <div className="order-2 space-y-4 lg:order-1">
            <ControlPanel />
          </div>

          <div className="order-1 min-w-0 space-y-4 lg:order-2">
            <div className="panel p-3 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-medium tracking-wide text-fg-subtle uppercase">
                    Browser lattice
                  </p>
                  <h2 className="text-sm font-semibold text-fg sm:text-base">
                    Gauge schedule visualization
                  </h2>
                </div>
                <PhaseClock />
              </div>
              <div className="h-[min(52vh,420px)] w-full overflow-hidden rounded-md border border-border bg-bg">
                <LatticeCanvas
                  lattice={lattice}
                  shot={lastShot}
                  activePhase={activePhase}
                  className="h-full w-full"
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-fg-subtle">
                <LegendDot color="var(--color-phase-r)" label="R · XX" />
                <LegendDot color="var(--color-phase-g)" label="G · YY" />
                <LegendDot color="var(--color-phase-b)" label="B · ZZ" />
                <LegendDot color="var(--color-error)" label="Data error" />
                <LegendDot color="var(--color-syndrome)" label="Detection / match" />
              </div>
            </div>

            <ThresholdChart />
          </div>

          <div className="order-3 space-y-4">
            <MetricsPanel />
            <div id="theory">
              <TheoryPanel />
            </div>
          </div>
        </section>

        <footer className="mt-10 border-t border-border pt-6 pb-10">
          <p className="max-w-3xl text-xs leading-relaxed text-fg-subtle">
            Resume language: Stim surface + Floquet QEC evaluation suite; tabbed
            geometry sandbox for Layer B composite invariants vs Layer C {"{5,4}"}{" "}
            hyperbolic Poincaré embedding and closed-surface constant-rate k/n —
            geometry path separate from the gated science core.
          </p>
        </footer>
      </main>
    </div>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="size-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}
