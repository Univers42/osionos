// The 3D look of each roster bot, ported from the Prismatica ASAP homepage robot (agent3d.js FORMS,
// MIT, Univers42 2026). Same body for every bot, different numbers: `e` is the head's superellipsoid
// exponent (2 a ball, 5 a soft cube), `sy` the eye height, `brow` its tilt; the rest are colours.

import type { BotKey } from "@/shared/config/bots";

export interface BotForm {
  e: number;
  sy: number;
  brow: number;
  shell: number;
  trim: number;
  ink: number;
  rough: number;
  metal: number;
  iris: number;
  bridge: number;
}

export const BOT_FORMS: Readonly<Record<BotKey, BotForm>> = {
  guide: { e: 2.6, sy: 1.0, brow: 0.0, shell: 0xf2f4f8, trim: 0x232838, ink: 0x1a2140, rough: 0.24, metal: 0.0, iris: 0x5b7cff, bridge: 0x4f6dff },
  architect: { e: 4.2, sy: 0.92, brow: -0.2, shell: 0x39414f, trim: 0xaab4c8, ink: 0xdfe6ff, rough: 0.3, metal: 0.5, iris: 0x8ea2ff, bridge: 0x8ea2ff },
  writer: { e: 2.1, sy: 1.1, brow: 0.16, shell: 0xa9a2f5, trim: 0x2a3050, ink: 0x1a2140, rough: 0.2, metal: 0.0, iris: 0xb09cff, bridge: 0x6a55f0 },
  analyst: { e: 3.0, sy: 1.0, brow: 0.06, shell: 0x2747d9, trim: 0xe8ecff, ink: 0xeaf0ff, rough: 0.16, metal: 0.25, iris: 0x9fe8ff, bridge: 0x9fe8ff },
  assistant: { e: 2.4, sy: 1.04, brow: 0.08, shell: 0x8fc2ff, trim: 0x1d2a4a, ink: 0x14203f, rough: 0.2, metal: 0.0, iris: 0xffffff, bridge: 0xffffff },
  apprentice: { e: 2.8, sy: 1.06, brow: 0.14, shell: 0xffc94d, trim: 0x33270f, ink: 0x33270f, rough: 0.22, metal: 0.0, iris: 0x6f8cff, bridge: 0xfff0b0 },
  keeper: { e: 2.2, sy: 0.96, brow: 0.1, shell: 0x7fd9a8, trim: 0x143326, ink: 0x12301f, rough: 0.22, metal: 0.0, iris: 0xd9ffe9, bridge: 0xb8ffd8 },
  courier: { e: 3.4, sy: 1.0, brow: 0.0, shell: 0xff8560, trim: 0x2b1f24, ink: 0x2b1620, rough: 0.24, metal: 0.0, iris: 0xffd9c4, bridge: 0xffc2a8 },
};
