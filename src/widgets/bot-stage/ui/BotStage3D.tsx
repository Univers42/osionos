// The lazy half of the stage: everything that imports three.js sits behind this module, so the
// entry chunk pays only for BotStage's selector. The canvas is created per mount, not rendered by
// React: StrictMode mounts twice, and a canvas whose context was force-lost cannot host a second one.
// The GL context is built one task after the mount, so StrictMode's throwaway mount (torn down in
// the same task) never builds one: force-losing it blocked the main thread for up to 14 s on
// software GL (CI's SwiftShader), freezing every assertion that ran meanwhile.

import React, { useEffect, useRef } from "react";

import type { BotKey } from "@/shared/config/bots";

import { mountStage, type StageHandle } from "./three/scene";

interface Props {
  form: BotKey;
  onLost: () => void;
}

const BotStage3D: React.FC<Props> = ({ form, onLost }) => {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = host.current;
    if (!box) return undefined;
    const canvas = document.createElement("canvas");
    canvas.className = "osio-bot-stage__canvas";
    canvas.dataset.running = "false";
    box.append(canvas);
    let stage: StageHandle | null = null;
    const start = window.setTimeout(() => {
      try {
        stage = mountStage({ canvas, form, onLost, onRunning: (running) => { canvas.dataset.running = String(running); } });
      } catch {
        onLost();
      }
    }, 0);
    return () => {
      window.clearTimeout(start);
      stage?.dispose();
      canvas.remove();
    };
  }, [form, onLost]);
  return <div ref={host} aria-hidden="true" data-testid="bot-stage-3d" data-form={form} className="osio-bot-stage" />;
};

export default BotStage3D;
