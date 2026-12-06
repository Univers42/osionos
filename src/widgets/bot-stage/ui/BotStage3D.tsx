// The lazy half of the stage: everything that imports three.js sits behind this module, so the
// entry chunk pays only for BotStage's selector. The canvas is created per mount, not rendered by
// React: StrictMode mounts twice, and a canvas whose context was force-lost cannot host a second one.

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
    try {
      stage = mountStage({ canvas, form, onLost, onRunning: (running) => { canvas.dataset.running = String(running); } });
    } catch {
      onLost();
    }
    return () => {
      stage?.dispose();
      canvas.remove();
    };
  }, [form, onLost]);
  return <div ref={host} aria-hidden="true" data-testid="bot-stage-3d" data-form={form} className="osio-bot-stage" />;
};

export default BotStage3D;
