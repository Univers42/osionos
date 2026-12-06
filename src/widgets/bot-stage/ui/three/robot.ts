// The robot's body for one form (agent3d.js, MIT, Univers42 2026): a superellipsoid head carrying
// two lenses, brows, cheeks and a mouth; ear pods, an antenna, a small torso and two floating hands.
// Built once per mount — a stage shows one bot, so nothing morphs.

import { BoxGeometry, CapsuleGeometry, CircleGeometry, CylinderGeometry, Group, Mesh, type Object3D, PlaneGeometry, RingGeometry, SphereGeometry, TorusGeometry, Vector3 } from "three";

import type { BotKey } from "@/shared/config/bots";

import { BOT_FORMS } from "../../model/forms";
import { type Accessory, buildAccessory } from "./accessories";
import { makeMaterials } from "./materials";

const R = 0.95;
const HEAD = { x: 1.5, y: 1.2, z: 1.08 };
const A = R * HEAD.x;
const B = R * HEAD.y;
const CZ = R * HEAD.z;

export interface RobotEye {
  side: number;
  open: Group;
  glad: Mesh;
  iris: Mesh;
  look: Group;
  brow: Mesh;
  lid: number;
}

export interface Robot {
  root: Group;
  body: Group;
  lower: Group;
  eyes: RobotEye[];
  hands: Mesh[];
  antenna: Group;
  hover: Mesh;
  smile: Mesh;
  laugh: Group;
  accessory: Accessory;
  sy: number;
  brow: number;
}

/** Superellipsoid of exponent `e` over a subdivided cube: 2 is a ball, 5 a soft cube. */
function superellipsoid(e: number): BoxGeometry {
  const geo = new BoxGeometry(1, 1, 1, 18, 18, 18);
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  const d = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
    const ax = Math.abs(d.x), ay = Math.abs(d.y), az = Math.abs(d.z);
    const t = R * Math.pow(ax ** e + ay ** e + az ** e, -1 / e);
    pos.setXYZ(i, d.x * t, d.y * t, d.z * t);
    const nx = Math.sign(d.x) * ax ** (e - 1), ny = Math.sign(d.y) * ay ** (e - 1), nz = Math.sign(d.z) * az ** (e - 1);
    const l = Math.hypot(nx, ny, nz) || 1;
    nrm.setXYZ(i, nx / l, ny / l, nz / l);
  }
  return geo;
}

/** Place `o` on the head's surface at (x, y), facing outwards, lifted by `lift`. */
function stick(o: Object3D, e: number, x: number, y: number, lift: number): void {
  const ux = Math.abs(x / A), uy = Math.abs(y / B);
  const w = Math.pow(Math.max(0.02, 1 - ux ** e - uy ** e), 1 / e);
  const n = new Vector3(Math.sign(x) * ux ** (e - 1) / A, Math.sign(y) * uy ** (e - 1) / B, w ** (e - 1) / CZ).normalize();
  o.position.set(x, y, w * CZ).addScaledVector(n, lift);
  o.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), n);
}

const at = <T extends Object3D>(o: T, x: number, y: number, z = 0): T => {
  o.position.set(x, y, z);
  return o;
};

export function buildRobot(key: BotKey): Robot {
  const form = BOT_FORMS[key];
  const m = makeMaterials(form);
  const root = new Group();
  const body = new Group();
  body.position.y = 0.45;
  root.add(body);
  const head = new Mesh(superellipsoid(form.e), m.shell);
  head.scale.set(HEAD.x, HEAD.y, HEAD.z);
  body.add(head);
  const on = <T extends Object3D>(o: T, x: number, y: number, lift: number): T => {
    stick(o, form.e, x, y, lift);
    body.add(o);
    return o;
  };

  const eyes = [-1, 1].map((side): RobotEye => {
    const g = on(new Group(), side * 0.66, 0.12, -0.05);
    const rim = new Mesh(new CylinderGeometry(0.56, 0.6, 0.42, 48), m.trim);
    rim.rotation.x = Math.PI / 2;
    g.add(rim, at(new Mesh(new TorusGeometry(0.52, 0.065, 12, 56), m.trim), 0, 0, 0.21), at(new Mesh(new CircleGeometry(0.5, 48), m.lens), 0, 0, 0.215));
    const face = at(new Group(), 0, 0, 0.23);
    const open = new Group();
    face.add(open);
    g.add(face);
    const iris = new Mesh(new CircleGeometry(0.35, 40), m.iris);
    iris.add(at(new Mesh(new RingGeometry(0.215, 0.315, 32, 1, Math.PI * 1.15, Math.PI * 0.7), m.soft), 0, 0, 0.006));
    iris.add(at(new Mesh(new RingGeometry(0.325, 0.352, 40), m.shade), 0, 0, 0.006));
    open.add(iris);
    const glint = at(new Mesh(new TorusGeometry(0.43, 0.014, 6, 20, 0.9), m.soft), 0, 0, 0.222);
    glint.rotation.z = 1.9;
    g.add(glint);
    const look = at(new Group(), 0, 0, 0.012);
    look.add(new Mesh(new CircleGeometry(0.2, 32), m.pupil));
    look.add(at(new Mesh(new CircleGeometry(0.078, 20), m.white), -0.085, 0.1, 0.012), at(new Mesh(new CircleGeometry(0.036, 14), m.white), 0.09, -0.085, 0.012));
    open.add(look);
    const glad = at(new Mesh(new TorusGeometry(0.24, 0.058, 8, 28, Math.PI), m.iris), 0, -0.08);
    glad.visible = false;
    face.add(glad);
    const brow = at(new Mesh(new CapsuleGeometry(0.05, 0.3, 4, 12), m.brow), -side * 0.04, 0.8, 0.2);
    brow.rotation.z = Math.PI / 2 + side * form.brow;
    g.add(brow);
    return { side, open, glad, iris, look, brow, lid: 1 };
  });

  on(new Mesh(new CapsuleGeometry(0.06, 0.2, 4, 12).rotateZ(Math.PI / 2), m.trim), 0, 0.14, 0.04);
  on(new Mesh(new CapsuleGeometry(0.035, 0.16, 4, 10).rotateZ(Math.PI / 2), m.bridge), 0, 0.86, 0.005);
  for (const side of [-1, 1]) on(new Mesh(new PlaneGeometry(0.5, 0.34), m.cheek), side * 1.02, -0.52, 0.012);
  const mouth = on(new Group(), 0, -0.68, 0.012);
  const smile = at(new Mesh(new TorusGeometry(0.15, 0.032, 8, 24, Math.PI), m.ink), 0, 0.07);
  smile.rotation.z = Math.PI;
  const laugh = at(new Group(), 0, 0.09);
  laugh.visible = false;
  const tongue = at(new Mesh(new CircleGeometry(0.085, 18), m.tongue), 0, -0.115, 0.006);
  tongue.scale.y = 0.7;
  laugh.add(new Mesh(new CircleGeometry(0.19, 28, Math.PI, Math.PI), m.ink), tongue);
  mouth.add(smile, laugh);

  const antenna = at(new Group(), 0, B - 0.04);
  antenna.add(at(new Mesh(new CylinderGeometry(0.13, 0.17, 0.08, 20), m.trim), 0, 0.02), at(new Mesh(new CylinderGeometry(0.03, 0.045, 0.4, 12), m.trim), 0, 0.22), at(new Mesh(new SphereGeometry(0.13, 20, 14), m.bridge), 0, 0.5));
  antenna.visible = key === "guide";
  body.add(antenna);
  for (const side of [-1, 1]) {
    const ear = at(new Mesh(new CylinderGeometry(0.32, 0.36, 0.2, 32), m.trim), side * (A + 0.02), 0);
    ear.rotation.z = -side * Math.PI / 2;
    const ring = at(new Mesh(new TorusGeometry(0.19, 0.035, 8, 28), m.bridge), side * (A + 0.13), 0);
    ring.rotation.y = Math.PI / 2;
    body.add(ear, ring);
  }

  const lower = new Group();
  body.add(lower);
  const torso = at(new Mesh(new SphereGeometry(1, 40, 28), m.shell), 0, -1.66);
  torso.scale.set(0.84, 0.66, 0.7);
  const belt = at(new Mesh(new TorusGeometry(0.2, 0.03, 8, 28), m.trim), 0, -1.58, 0.69);
  belt.rotation.x = 0.1;
  const seam = at(new Mesh(new TorusGeometry(0.775, 0.016, 6, 56), m.trim), 0, -1.9);
  seam.rotation.x = Math.PI / 2;
  seam.scale.set(1, 0.84, 1);
  const hover = at(new Mesh(new TorusGeometry(0.4, 0.028, 8, 40), m.bridge), 0, -2.5);
  hover.rotation.x = Math.PI / 2;
  const badge = at(new Mesh(new CircleGeometry(0.18, 24), m.bridge), 0, -1.58, 0.685);
  badge.rotation.x = 0.1;
  lower.add(at(new Mesh(new CylinderGeometry(0.36, 0.42, 0.3, 28), m.trim), 0, -B - 0.02), torso, belt, seam, at(new Mesh(new CylinderGeometry(0.3, 0.22, 0.12, 28), m.trim), 0, -2.33), hover, badge);

  const hands = [-1, 1].map((side) => {
    const hand = at(new Mesh(new SphereGeometry(0.23, 24, 16), m.shell), side * 1.14, -1.2, 0.55);
    hand.scale.set(0.95, 1.15, 0.95);
    hand.userData.side = side;
    const cuff = at(new Mesh(new TorusGeometry(0.2, 0.03, 6, 24), m.trim), 0, 0.11);
    cuff.rotation.x = Math.PI / 2;
    hand.add(cuff);
    root.add(hand);
    return hand;
  });

  const accessory = buildAccessory(key, m);
  body.add(accessory.group);
  return { root, body, lower, eyes, hands, antenna, hover, smile, laugh, accessory, sy: form.sy, brow: form.brow };
}
