import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { StudioClockContext } from "./studio-scene-layers";
import { maneuvers, sampleMove, type Move, type MoveFrame, type RobotLevel } from "./robot-maneuvers";

export function useRobotManeuvers(level: RobotLevel, mode: string, busy: boolean) {
  const clock = useContext(StudioClockContext);
  const frame = useRef<MoveFrame | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const next = useRef({ 1: 0, 2: 0, 3: 0 });
  const start = useRef(0);
  const due = useRef(0);
  const cancel = useCallback(() => {
    if (clock) due.current = clock.elapsed + 8 + level;
    frame.current = null;
    setMove(null);
  }, [clock, level]);
  const play = useCallback((choice: Move) => {
    if (!clock?.isRunning || mode === "off") return;
    start.current = clock.elapsed;
    setMove(choice);
  }, [clock, mode]);

  useEffect(() => {
    if (!clock || mode === "off" || (move && !maneuvers[level].some(m => m.id === move.id))) {
      cancel();
      return;
    }
    // Sample before the wake, flight controller and joints read this frame.
    due.current = clock.elapsed + 8 + level;
    return clock.add(-1, ({ elapsed, dt }) => {
      if (!dt) return;
      if (move) {
        const t = (elapsed - start.current) / move.seconds;
        if (t >= 1) cancel();
        else frame.current = sampleMove(move, t);
      } else if (!busy && mode === "auto" && elapsed >= due.current) {
        const choices = maneuvers[level];
        play(choices[next.current[level]++ % choices.length]);
      }
    }, { everyVsync: true });
  }, [busy, cancel, clock, level, mode, move, play]);
  return { move, frame, play, cancel };
}
