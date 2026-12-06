// A roster bot in 3D where it can be, its 2D picture everywhere else. Picks the mode before any
// three.js code loads: no WebGL, reduced motion, or another stage already on screen all mean the
// caller's fallback, unchanged — so the fallback path is exactly the 2D screen that shipped before.

import React, { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";

import { usePrefersReducedMotion } from "@/entities/page/ui/coverMedia";
import type { BotKey } from "@/shared/config/bots";

import { acquireStage, stageHolder, stageMode, subscribeStage } from "../model/stageLease";

interface Props {
  form: BotKey;
  /** The 2D picture shown without WebGL, under reduced motion, or while the 3D chunk loads. */
  fallback: React.ReactNode;
}

interface StageProps {
  form: BotKey;
  onLost: () => void;
}

/** A chunk that failed to load (offline, stale deploy) is a lost stage, not an error screen. */
const ChunkFailed: React.FC<StageProps> = ({ onLost }) => {
  useEffect(onLost, [onLost]);
  return null;
};

const BotStage3D = lazy(() => import("./BotStage3D").catch(() => ({ default: ChunkFailed })));

// Caveat: existence, not capability — a browser that exposes WebGL but blocks context creation
// (software rendering disabled, GPU blocklist) still loads the chunk once; the renderer then
// throws and onLost switches to the fallback. A probe context would spend the single lease.
const hasWebGL = (): boolean => typeof window !== "undefined" && typeof window.WebGLRenderingContext === "function";

export const BotStage: React.FC<Props> = ({ form, fallback }) => {
  const reducedMotion = usePrefersReducedMotion();
  const [lost, setLost] = useState(false);
  const [owner] = useState(() => Symbol("bot-stage"));
  const leased = useSyncExternalStore(subscribeStage, () => stageHolder() === owner, () => false);
  const onLost = useCallback(() => setLost(true), []);
  const wanted = !lost && !reducedMotion && hasWebGL();
  useEffect(() => {
    if (!wanted) return undefined;
    return acquireStage(owner) ?? undefined;
  }, [wanted, owner]);
  if (stageMode({ webgl: wanted, reducedMotion, leased }) === "fallback") return <>{fallback}</>;
  return (
    <Suspense fallback={fallback}>
      <BotStage3D form={form} onLost={onLost} />
    </Suspense>
  );
};
