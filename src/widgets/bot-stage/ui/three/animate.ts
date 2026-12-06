// The idle life of the robot (agent3d.js, MIT, Univers42 2026), trimmed to what a stage needs:
// it floats, blinks, sways its antenna, follows the pointer with its eyes and head, and on hover
// hops, leans in, smiles with its eyes and waves. Springs integrate with a clamped dt, so a long
// pause (hidden tab) never makes it jump.

import type { Robot } from "./robot";

export interface Pointer {
  /** Pointer position relative to the stage centre, each axis in [-1, 1]. */
  x: number;
  y: number;
  inside: boolean;
}

export interface RobotState {
  yaw: number;
  pitch: number;
  hop: number;
  hopV: number;
  near: number;
  joy: number;
  wave: number;
  blinkAt: number;
}

export const restingState = (): RobotState => ({ yaw: 0, pitch: 0, hop: 0, hopV: 0, near: 0, joy: 0, wave: 0, blinkAt: 2 });

/** The hover reaction: a hop, glad eyes and a wave. */
export function greet(st: RobotState): void {
  st.hopV += 9;
  st.joy = 1;
  st.wave = 1;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (v: number) => v * v * (3 - 2 * v);
export const MAX_STEP = 1 / 30;

export function stepRobot(robot: Robot, st: RobotState, rawDt: number, t: number, ptr: Pointer, random: () => number = Math.random): void {
  const dt = Math.min(Math.max(rawDt, 0), MAX_STEP);
  const k5 = Math.min(1, dt * 5);
  const lx = ptr.inside ? clamp(ptr.x, -1, 1) : 0;
  const ly = ptr.inside ? clamp(ptr.y, -1, 1) : 0;
  st.yaw = lerp(st.yaw, lx * 0.55, k5);
  st.pitch = lerp(st.pitch, ly * 0.32, k5);
  st.hopV += (-st.hop * 190 - st.hopV * 9) * dt;
  st.hop += st.hopV * dt;
  st.near = lerp(st.near, ptr.inside ? 1 : 0, Math.min(1, dt * 6));
  st.joy = Math.max(0, st.joy - dt * 0.75);
  st.wave = Math.max(0, st.wave - dt * 0.8);

  robot.root.position.y = Math.sin(t * 1.5) * 0.09 + st.hop * 0.4;
  robot.root.scale.setScalar(1 + st.near * 0.05);
  const roll = Math.sin(t * 0.9) * 0.03;
  robot.body.rotation.set(st.pitch, st.yaw, roll);
  robot.lower.rotation.set(-st.pitch * 0.7, -st.yaw * 0.55, -roll * 0.8);
  robot.antenna.rotation.z = -st.yaw * 0.25 + Math.sin(t * 2.2) * 0.05 - st.hopV * 0.01;
  robot.hover.scale.setScalar(1 + Math.sin(t * 5) * 0.06 - st.hop * 0.15);

  if (t > st.blinkAt) st.blinkAt = t + 2.5 + random() * 3.5;
  const lidTarget = st.blinkAt - t < 0.13 ? 0.08 : 1;
  const glad = st.joy > 0.3;
  const big = 1 + st.near * 0.06;
  for (const eye of robot.eyes) {
    eye.iris.position.set(lx * 0.05, -ly * 0.04, 0);
    eye.look.position.x = lx * 0.13;
    eye.look.position.y = -ly * 0.1;
    eye.lid = lerp(eye.lid, lidTarget, Math.min(1, dt * 30));
    eye.open.scale.set(big, robot.sy * eye.lid * big, 1);
    eye.open.visible = !glad;
    eye.glad.visible = glad;
    eye.brow.rotation.z = Math.PI / 2 + eye.side * (robot.brow - st.joy * 0.22 - st.near * 0.12);
    eye.brow.position.y = 0.8 + st.joy * 0.09 + st.near * 0.04;
  }
  robot.smile.visible = !glad;
  robot.laugh.visible = glad;
  robot.smile.scale.setScalar(1 + st.near * 0.25);

  const wave = ease(clamp(st.wave * 1.6, 0, 1));
  for (const hand of robot.hands) {
    const side = hand.userData.side as number;
    const w = side > 0 ? wave : 0;
    const sway = Math.sin(t * 1.7 + side) * 0.07;
    hand.position.set(side * (1.14 + w * 0.62 - st.near * 0.14) + st.yaw * 0.2 + (w ? Math.sin(t * 16) * 0.09 : 0), -1.2 + sway + w * 1.0 + st.near * 0.2 - st.hop * 0.2, 0.55 - Math.abs(st.yaw) * 0.15 + st.near * 0.2);
  }
  robot.accessory.spin.forEach((mesh, i) => {
    mesh.rotation.y = t * (1.1 + i * 0.5);
  });
  if (robot.accessory.orbit) robot.accessory.orbit.rotation.z = t * 0.9;
}
