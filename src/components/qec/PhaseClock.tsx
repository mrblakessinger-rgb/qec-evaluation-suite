import { Pause, Play, SkipForward, RotateCcw } from "lucide-react";
import {
  FLOQUET_PHASE_ORDER,
  PHASE_CHECK_LABEL,
  ROUND_PLAYBACK_MS,
  phaseAtRound,
  phaseLabel,
} from "@/lib/floquet-sim";
import { FLOQUET_PHASE_FREQ_HZ } from "@/lib/qec/floquet-sonifier";
import { useLabStore } from "@/lib/qec/store";
import { cn } from "@/lib/utils";

export function PhaseClock() {
  const activePhase = useLabStore((s) => s.activePhase);
  const currentRound = useLabStore((s) => s.currentRound);
  const isPlaying = useLabStore((s) => s.isPlaying);
  const scheduleAudioOn = useLabStore((s) => s.scheduleAudioOn);
  const stepRound = useLabStore((s) => s.stepRound);
  const togglePlay = useLabStore((s) => s.togglePlay);
  const resetRound = useLabStore((s) => s.resetRound);
  const setScheduleAudio = useLabStore((s) => s.setScheduleAudio);

  const phase = activePhase ?? phaseAtRound(currentRound);
  const label = phaseLabel(phase);

  return (
    <div className="flex flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-2">
      <div className="text-right sm:text-left">
        <div className="mono text-[11px] text-fg-muted">
          round <span className="text-fg">{currentRound}</span>
          <span className="mx-1 text-fg-subtle">·</span>
          <span className="text-fg">{label}</span>
        </div>
        <div className="text-[10px] text-fg-subtle">
          {isPlaying ? `playing · ${ROUND_PLAYBACK_MS} ms/round` : "paused"}
        </div>
      </div>

      <div className="inline-flex items-center gap-1 rounded-full border border-border bg-bg-subtle p-1">
        {FLOQUET_PHASE_ORDER.map((ph) => (
          <span
            key={ph}
            title={`${ph} · ${PHASE_CHECK_LABEL[ph]} · ${FLOQUET_PHASE_FREQ_HZ[ph]} Hz`}
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition",
              phase === ph
                ? "bg-accent/20 text-accent ring-1 ring-accent/40"
                : "text-fg-subtle",
            )}
          >
            {ph}
          </span>
        ))}
      </div>

      <div className="inline-flex items-center gap-0.5 rounded-md border border-border bg-bg-subtle p-0.5">
        <button
          type="button"
          onClick={stepRound}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-fg-muted hover:bg-bg-elevated hover:text-fg"
          title="Step next measurement round"
        >
          <SkipForward className="size-3.5" />
          Step
        </button>
        <button
          type="button"
          onClick={togglePlay}
          className={cn(
            "inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium",
            isPlaying
              ? "bg-accent/15 text-accent"
              : "text-fg-muted hover:bg-bg-elevated hover:text-fg",
          )}
          title={isPlaying ? "Pause schedule" : "Play schedule"}
        >
          {isPlaying ? (
            <>
              <Pause className="size-3.5" />
              Pause
            </>
          ) : (
            <>
              <Play className="size-3.5" />
              Play
            </>
          )}
        </button>
        <button
          type="button"
          onClick={resetRound}
          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-fg-muted hover:bg-bg-elevated hover:text-fg"
          title="Reset to round 0"
        >
          <RotateCcw className="size-3.5" />
          Reset
        </button>
      </div>

      <div
        className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg-subtle px-2 py-1"
        title="Schedule phase tones (UX cue, not a physics observable)"
      >
        <span className="text-[10px] text-fg-muted">Schedule audio</span>
        <div
          className="inline-flex rounded-full border border-border bg-bg p-0.5"
          role="group"
          aria-label="Schedule audio Off or On"
        >
          <button
            type="button"
            onClick={() => void setScheduleAudio(false)}
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-medium",
              !scheduleAudioOn ? "bg-bg-elevated text-fg" : "text-fg-muted",
            )}
          >
            Off
          </button>
          <button
            type="button"
            onClick={() => void setScheduleAudio(true)}
            className={cn(
              "rounded-full px-2 py-0.5 text-[10px] font-medium",
              scheduleAudioOn ? "bg-accent text-accent-fg" : "text-fg-muted",
            )}
          >
            On
          </button>
        </div>
      </div>
    </div>
  );
}
