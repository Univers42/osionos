// What each bot carries above its head (agent3d.js, MIT, Univers42 2026): the architect's stacked
// discs, the writer's pen and lines, the analyst's orbit and bars, and so on. One per form.

import { BoxGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, type Object3D, OctahedronGeometry, SphereGeometry, TorusGeometry } from "three";

import type { BotKey } from "@/shared/config/bots";

import type { RobotMaterials } from "./materials";

/** Parts the animator turns: `spin` rotates about y, `orbit` about z. */
export interface Accessory {
  group: Group;
  spin: Object3D[];
  orbit: Group | null;
}

const capsuleBar = (radius: number, length: number, mat: RobotMaterials["accent"]) => {
  const mesh = new Mesh(new CapsuleGeometry(radius, length, 4, 10), mat);
  mesh.rotation.z = Math.PI / 2;
  return mesh;
};

const BUILDERS: Record<BotKey, (m: RobotMaterials, out: Accessory) => void> = {
  architect: (m, out) => {
    out.group.position.y = 1.55;
    for (let i = 0; i < 3; i++) {
      const disc = new Mesh(new CylinderGeometry(0.62, 0.62, 0.17, 40), m.accent);
      disc.position.y = i * 0.27;
      out.group.add(disc);
    }
    out.spin.push(out.group);
  },
  writer: (m, out) => {
    const pen = new Group();
    pen.add(new Mesh(new CapsuleGeometry(0.1, 1.15, 6, 16), m.accent));
    const nib = new Mesh(new ConeGeometry(0.1, 0.3, 16), m.pale);
    nib.position.y = -0.82;
    nib.rotation.x = Math.PI;
    pen.add(nib);
    pen.position.set(2.5, 0.1, 0.3);
    pen.rotation.z = -0.5;
    out.group.add(pen);
    [1.5, 1.1, 1.3].forEach((width, i) => {
      const line = capsuleBar(0.055, width, m.accent);
      line.position.set(-0.75 + width / 2, 1.95 - i * 0.24, 0);
      out.group.add(line);
    });
  },
  analyst: (m, out) => {
    const ring = new Group();
    ring.rotation.x = 1.15;
    ring.add(new Mesh(new TorusGeometry(2.45, 0.03, 10, 120), m.accent));
    const moon = new Mesh(new SphereGeometry(0.13, 20, 12), m.pale);
    moon.position.x = 2.45;
    ring.add(moon);
    out.group.add(ring);
    out.orbit = ring;
    [0.35, 0.62, 0.9].forEach((height, i) => {
      const bar = new Mesh(new CapsuleGeometry(0.1, height, 4, 12), m.accent);
      bar.position.set(-0.32 + i * 0.32, 1.3 + height / 2, 0);
      out.group.add(bar);
    });
  },
  assistant: (m, out) => {
    out.group.position.y = 1.75;
    for (const [x, y, r] of [[0, 0.1, 0.34], [0.55, 0.42, 0.15], [-0.5, 0.4, 0.12]] as const) {
      const spark = new Mesh(new OctahedronGeometry(r), m.accent);
      spark.scale.y = 1.5;
      spark.position.set(x, y, 0);
      out.group.add(spark);
      out.spin.push(spark);
    }
  },
  apprentice: (m, out) => {
    out.group.position.y = 1.95;
    out.group.rotation.z = 0.12;
    out.group.add(new Mesh(new BoxGeometry(0.9, 1.05, 0.07), m.pale));
    [0.5, 0.34, 0.5, 0.26].forEach((width, i) => {
      const line = new Mesh(new CapsuleGeometry(0.035, width, 4, 8), m.accent);
      line.rotation.z = Math.PI / 2;
      line.position.set(-0.28 + width / 2, 0.3 - i * 0.2, 0.05);
      out.group.add(line);
    });
  },
  keeper: (m, out) => {
    out.group.position.y = 1.75;
    const box = new Mesh(new BoxGeometry(0.62, 0.62, 0.62), m.accent);
    box.rotation.set(0.5, 0.78, 0);
    out.group.add(box);
    const dot = new Mesh(new SphereGeometry(0.4, 20, 14), m.pale);
    dot.scale.setScalar(0.5);
    out.group.add(dot);
    out.spin.push(box);
  },
  courier: (m, out) => {
    out.group.position.y = 1.7;
    const a = new Mesh(new TorusGeometry(0.3, 0.075, 10, 32), m.accent);
    a.position.x = -0.22;
    a.scale.x = 1.25;
    const b = new Mesh(new TorusGeometry(0.3, 0.075, 10, 32), m.pale);
    b.position.x = 0.22;
    b.scale.x = 1.25;
    b.rotation.x = Math.PI / 2;
    out.group.add(a, b);
  },
  // The guide carries nothing: its antenna is its sign.
  guide: () => undefined,
};

export function buildAccessory(key: BotKey, materials: RobotMaterials): Accessory {
  const out: Accessory = { group: new Group(), spin: [], orbit: null };
  BUILDERS[key](materials, out);
  return out;
}
