// The robot's materials for one form (agent3d.js, MIT, Univers42 2026). The cheek blush is a small
// radial canvas texture; everything here is disposed with the scene (disposeScene).

import { CanvasTexture, Color, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial } from "three";

import type { BotForm } from "../../model/forms";

export function makeMaterials(form: BotForm) {
  const basic = (color: number, extra: Partial<ConstructorParameters<typeof MeshBasicMaterial>[0]> = {}) =>
    new MeshBasicMaterial({ color, toneMapped: false, ...extra });
  return {
    shell: new MeshPhysicalMaterial({ color: form.shell, roughness: form.rough, metalness: form.metal, clearcoat: 1, clearcoatRoughness: 0.08 }),
    lens: new MeshPhysicalMaterial({ color: 0x04050a, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.02 }),
    iris: basic(form.iris),
    trim: new MeshPhysicalMaterial({ color: form.trim, roughness: 0.34, metalness: 0.6, clearcoat: 0.7, clearcoatRoughness: 0.2 }),
    ink: basic(form.ink),
    brow: new MeshStandardMaterial({ color: form.trim, roughness: 0.5 }),
    bridge: new MeshStandardMaterial({ color: 0x0a0c14, emissive: new Color(form.bridge), emissiveIntensity: 1.6, roughness: 0.3 }),
    white: basic(0xffffff),
    soft: basic(0xffffff, { transparent: true, opacity: 0.32, depthWrite: false }),
    shade: basic(0x05070f, { transparent: true, opacity: 0.35, depthWrite: false }),
    pupil: basic(0x05070f),
    tongue: basic(0xff7a9c),
    cheek: basic(0xffffff, { transparent: true, depthWrite: false, opacity: 0.6, map: blushTexture() }),
    accent: new MeshPhysicalMaterial({ color: 0x8ea2ff, roughness: 0.2, metalness: 0.2, clearcoat: 1, emissive: 0x2340c8, emissiveIntensity: 0.35 }),
    pale: new MeshPhysicalMaterial({ color: 0xf1f2ee, roughness: 0.25, clearcoat: 1 }),
  };
}

export type RobotMaterials = ReturnType<typeof makeMaterials>;

function blushTexture(): CanvasTexture | null {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  gradient.addColorStop(0, "rgba(255,120,160,1)");
  gradient.addColorStop(0.55, "rgba(255,120,160,.7)");
  gradient.addColorStop(1, "rgba(255,120,160,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(canvas);
}
