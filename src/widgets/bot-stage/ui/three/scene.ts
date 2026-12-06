// One robot on one canvas: renderer, room light and camera from agent3d.js (MIT, Univers42 2026),
// a frame loop that runs only while the stage is both on screen and in a visible tab, and a
// teardown that frees every GPU resource and the WebGL context itself.

import { ACESFilmicToneMapping, DirectionalLight, type Material, type Mesh, PerspectiveCamera, PMREMGenerator, PointLight, Scene, type Texture, WebGLRenderer } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

import type { BotKey } from "@/shared/config/bots";

import { greet, type Pointer, restingState, stepRobot } from "./animate";
import { buildRobot } from "./robot";

export interface StageHandle {
  dispose(): void;
}

interface StageOptions {
  canvas: HTMLCanvasElement;
  form: BotKey;
  /** Called once when WebGL is lost or a frame throws; the caller falls back to 2D. */
  onLost: () => void;
  /** Running state, for the DOM (`data-running`) and tests. */
  onRunning: (running: boolean) => void;
}

/** Frees geometry, materials and their textures under `scene`, each once. */
export function disposeScene(scene: Scene): void {
  const seen = new Set<Material | Texture>();
  scene.traverse((node) => {
    const mesh = node as Mesh;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      const map = (material as Material & { map?: Texture | null }).map;
      for (const resource of map ? [map, material] : [material]) {
        if (seen.has(resource)) continue;
        seen.add(resource);
        resource.dispose();
      }
    }
  });
}

export function mountStage({ canvas, form, onLost, onRunning }: StageOptions): StageHandle {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(Math.max(window.devicePixelRatio || 1, 1.5), 2));
  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.7;
  const camera = new PerspectiveCamera(22, 1, 1, 60);
  camera.position.z = 20;
  const key = new DirectionalLight(0xffffff, 2.2);
  key.position.set(-4, 7, 9);
  const rim = new PointLight(0x4a6bff, 40, 0, 1.4);
  rim.position.set(0, 1.5, -3);
  const fill = new DirectionalLight(0xbcc8ff, 0.5);
  fill.position.set(5, -2, 6);
  const robot = buildRobot(form);
  scene.add(key, rim, fill, robot.root);

  const fit = () => {
    const side = Math.max(1, Math.round(canvas.clientWidth || canvas.width));
    renderer.setSize(side, side, false);
  };
  fit();
  const st = restingState();
  const ptr: Pointer = { x: 0, y: 0, inside: false };
  let onScreen = true;
  let raf = 0;
  let last = 0;
  let dead = false;

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    try {
      stepRobot(robot, st, dt, now / 1000, ptr);
      renderer.render(scene, camera);
    } catch {
      lose();
    }
  };
  const sync = () => {
    const run = !dead && onScreen && !document.hidden;
    if (run && !raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    onRunning(run);
  };
  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? onScreen;
    sync();
  });
  observer.observe(canvas);
  const onMove = (event: PointerEvent) => {
    const box = canvas.getBoundingClientRect();
    ptr.x = ((event.clientX - box.left) / box.width) * 2 - 1;
    ptr.y = ((event.clientY - box.top) / box.height) * 2 - 1;
  };
  const onEnter = () => {
    ptr.inside = true;
    greet(st);
  };
  const onLeave = () => {
    ptr.inside = false;
  };
  const onContextLost = (event: Event) => {
    event.preventDefault();
    lose();
  };
  document.addEventListener("visibilitychange", sync);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerenter", onEnter);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("webglcontextlost", onContextLost);
  sync();

  function teardown(): void {
    if (dead) return;
    dead = true;
    sync();
    observer.disconnect();
    document.removeEventListener("visibilitychange", sync);
    canvas.removeEventListener("pointermove", onMove);
    canvas.removeEventListener("pointerenter", onEnter);
    canvas.removeEventListener("pointerleave", onLeave);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    disposeScene(scene);
    envTarget.dispose();
    pmrem.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  function lose(): void {
    if (dead) return;
    teardown();
    onLost();
  }
  return { dispose: teardown };
}
