import * as THREE from "three";
import { mulberry32 } from "./noise";

/* ------------------------------------------------------------------ */
/* Block ids                                                           */
/* ------------------------------------------------------------------ */
export const B = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  LOG: 4,
  LEAVES: 5,
  SAND: 6,
  PLANK: 7,
  BRICK: 8,
  GLASS: 9,
  WATER: 10,
  BEDROCK: 11,
} as const;

export type BlockId = (typeof B)[keyof typeof B];

/** hotbar order — 9 placeable blocks */
export const PLACEABLE: number[] = [
  B.GRASS,
  B.DIRT,
  B.STONE,
  B.LOG,
  B.PLANK,
  B.LEAVES,
  B.SAND,
  B.BRICK,
  B.GLASS,
];

export const NAMES: Record<number, string> = {
  [B.GRASS]: "چمن",
  [B.DIRT]: "خاک",
  [B.STONE]: "سنگ",
  [B.LOG]: "کندهٔ درخت",
  [B.LEAVES]: "برگ",
  [B.SAND]: "ماسه",
  [B.PLANK]: "تخته",
  [B.BRICK]: "آجر",
  [B.GLASS]: "شیشه",
  [B.WATER]: "آب",
  [B.BEDROCK]: "سنگ بستر",
};

/** particle burst color per block */
export const PARTICLE_COLOR: Record<number, number> = {
  [B.GRASS]: 0x5ca62e,
  [B.DIRT]: 0x8a5c38,
  [B.STONE]: 0x8f8f8f,
  [B.LOG]: 0x6b4a28,
  [B.LEAVES]: 0x3f7c20,
  [B.SAND]: 0xd9ce9f,
  [B.PLANK]: 0xa87e4a,
  [B.BRICK]: 0x9a4a3c,
  [B.GLASS]: 0xcfeef5,
  [B.BEDROCK]: 0x3a3a3a,
};

/* ------------------------------------------------------------------ */
/* Procedural 16×16 pixel textures                                     */
/* ------------------------------------------------------------------ */
function c16(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 16;
  const ctx = c.getContext("2d")!;
  return [c, ctx];
}

type RGB = [number, number, number];

function fillJitter(
  ctx: CanvasRenderingContext2D,
  base: RGB,
  amt: number,
  rnd: () => number
) {
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const d = (rnd() - 0.5) * 2 * amt;
      ctx.fillStyle = `rgb(${base[0] + d | 0},${base[1] + d | 0},${base[2] + d | 0})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
}

function speckle(
  ctx: CanvasRenderingContext2D,
  col: RGB,
  n: number,
  rnd: () => number
) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgb(${col[0]},${col[1]},${col[2]})`;
    ctx.fillRect((rnd() * 16) | 0, (rnd() * 16) | 0, 1, 1);
  }
}

const GRASS_GREEN: RGB = [94, 168, 46];
const DIRT_BROWN: RGB = [134, 92, 56];

function texGrassTop() {
  const [c, ctx] = c16();
  const rnd = mulberry32(11);
  fillJitter(ctx, GRASS_GREEN, 16, rnd);
  speckle(ctx, [62, 122, 30], 22, rnd);
  speckle(ctx, [122, 196, 66], 12, rnd);
  return c;
}
function texDirt() {
  const [c, ctx] = c16();
  const rnd = mulberry32(22);
  fillJitter(ctx, DIRT_BROWN, 14, rnd);
  speckle(ctx, [104, 70, 42], 20, rnd);
  speckle(ctx, [158, 112, 70], 12, rnd);
  return c;
}
function texGrassSide() {
  const [c, ctx] = c16();
  const rnd = mulberry32(33);
  fillJitter(ctx, DIRT_BROWN, 14, rnd);
  speckle(ctx, [104, 70, 42], 16, rnd);
  for (let x = 0; x < 16; x++) {
    const depth = 3 + (rnd() < 0.45 ? 1 : 0) + (rnd() < 0.18 ? 1 : 0);
    for (let y = 0; y < depth; y++) {
      const d = (rnd() - 0.5) * 26;
      ctx.fillStyle = `rgb(${GRASS_GREEN[0] + d | 0},${GRASS_GREEN[1] + d | 0},${GRASS_GREEN[2] + d | 0})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}
function texStone() {
  const [c, ctx] = c16();
  const rnd = mulberry32(44);
  fillJitter(ctx, [136, 136, 136], 11, rnd);
  for (let i = 0; i < 7; i++) {
    const px = (rnd() * 13) | 0;
    const py = (rnd() * 13) | 0;
    const w = 2 + ((rnd() * 2) | 0);
    ctx.fillStyle = "rgb(110,110,110)";
    ctx.fillRect(px, py, w, 2);
    ctx.fillStyle = "rgb(156,156,156)";
    ctx.fillRect(px, py - 1 > 0 ? py - 1 : 0, w, 1);
  }
  return c;
}
function texLogSide() {
  const [c, ctx] = c16();
  const rnd = mulberry32(55);
  fillJitter(ctx, [104, 72, 40], 8, rnd);
  for (let sx of [1, 4, 8, 11, 14]) {
    for (let y = 0; y < 16; y++) {
      const d = (rnd() - 0.5) * 16;
      ctx.fillStyle = `rgb(${76 + d | 0},${52 + d | 0},${28 + d | 0})`;
      ctx.fillRect(sx + (rnd() < 0.2 ? 1 : 0), y, 1, 1);
    }
  }
  speckle(ctx, [130, 94, 54], 10, rnd);
  return c;
}
function texLogTop() {
  const [c, ctx] = c16();
  ctx.fillStyle = "rgb(150,114,66)";
  ctx.fillRect(0, 0, 16, 16);
  ctx.strokeStyle = "rgb(96,66,36)";
  for (const r of [7, 5, 3]) {
    ctx.strokeRect(8 - r, 8 - r, r * 2, r * 2);
  }
  ctx.fillStyle = "rgb(176,138,84)";
  ctx.fillRect(6, 6, 4, 4);
  return c;
}
function texLeaves() {
  const [c, ctx] = c16();
  const rnd = mulberry32(66);
  fillJitter(ctx, [58, 118, 32], 20, rnd);
  speckle(ctx, [36, 82, 18], 42, rnd);
  speckle(ctx, [92, 160, 52], 16, rnd);
  return c;
}
function texSand() {
  const [c, ctx] = c16();
  const rnd = mulberry32(77);
  fillJitter(ctx, [217, 206, 160], 10, rnd);
  speckle(ctx, [196, 182, 132], 18, rnd);
  return c;
}
function texPlank() {
  const [c, ctx] = c16();
  const rnd = mulberry32(88);
  fillJitter(ctx, [168, 126, 74], 8, rnd);
  ctx.fillStyle = "rgb(118,84,46)";
  for (const y of [3, 7, 11, 15]) ctx.fillRect(0, y, 16, 1);
  ctx.fillRect(4, 0, 1, 3);
  ctx.fillRect(12, 4, 1, 3);
  ctx.fillRect(2, 8, 1, 3);
  ctx.fillRect(9, 12, 1, 3);
  speckle(ctx, [146, 106, 60], 10, rnd);
  return c;
}
function texBrick() {
  const [c, ctx] = c16();
  const rnd = mulberry32(99);
  ctx.fillStyle = "rgb(188,180,172)";
  ctx.fillRect(0, 0, 16, 16);
  for (let row = 0; row < 4; row++) {
    const off = row % 2 === 0 ? 0 : 4;
    for (let bx = -1; bx < 3; bx++) {
      const x0 = bx * 8 + off;
      for (let y = row * 4; y < row * 4 + 3; y++) {
        for (let x = x0; x < x0 + 7; x++) {
          if (x < 0 || x > 15) continue;
          const d = (rnd() - 0.5) * 22;
          ctx.fillStyle = `rgb(${152 + d | 0},${72 + d | 0},${58 + d | 0})`;
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  return c;
}
function texGlass() {
  const [c, ctx] = c16();
  ctx.clearRect(0, 0, 16, 16);
  ctx.fillStyle = "rgba(212,238,248,0.13)";
  ctx.fillRect(0, 0, 16, 16);
  ctx.fillStyle = "rgba(235,250,255,0.95)";
  ctx.fillRect(0, 0, 16, 1);
  ctx.fillRect(0, 15, 16, 1);
  ctx.fillRect(0, 0, 1, 16);
  ctx.fillRect(15, 0, 1, 16);
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  ctx.fillRect(2, 10, 1, 3);
  ctx.fillRect(3, 9, 1, 1);
  ctx.fillRect(10, 2, 1, 4);
  ctx.fillRect(11, 3, 1, 2);
  return c;
}
function texBedrock() {
  const [c, ctx] = c16();
  const rnd = mulberry32(111);
  fillJitter(ctx, [62, 62, 62], 22, rnd);
  speckle(ctx, [30, 30, 30], 30, rnd);
  speckle(ctx, [92, 92, 92], 12, rnd);
  return c;
}

function toTex(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const T = {
  grassTop: toTex(texGrassTop()),
  grassSide: toTex(texGrassSide()),
  dirt: toTex(texDirt()),
  stone: toTex(texStone()),
  logSide: toTex(texLogSide()),
  logTop: toTex(texLogTop()),
  leaves: toTex(texLeaves()),
  sand: toTex(texSand()),
  plank: toTex(texPlank()),
  brick: toTex(texBrick()),
  glass: toTex(texGlass()),
  bedrock: toTex(texBedrock()),
};

const lam = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map });

/** materials per block id — order: +x, -x, +y(top), -y(bottom), +z, -z */
export const BLOCK_MATERIALS: Record<number, THREE.Material | THREE.Material[]> = {
  [B.GRASS]: [T.grassSide, T.grassSide, T.grassTop, T.dirt, T.grassSide, T.grassSide].map(
    (t) => lam(t as THREE.Texture)
  ),
  [B.DIRT]: lam(T.dirt),
  [B.STONE]: lam(T.stone),
  [B.LOG]: [T.logSide, T.logSide, T.logTop, T.logTop, T.logSide, T.logSide].map((t) =>
    lam(t as THREE.Texture)
  ),
  [B.LEAVES]: lam(T.leaves),
  [B.SAND]: lam(T.sand),
  [B.PLANK]: lam(T.plank),
  [B.BRICK]: lam(T.brick),
  [B.GLASS]: new THREE.MeshLambertMaterial({
    map: T.glass,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  }),
  [B.BEDROCK]: lam(T.bedrock),
};

/** blocks that hide faces of their neighbours */
export function isOpaque(id: number): boolean {
  return id !== B.AIR && id !== B.WATER && id !== B.GLASS;
}

/** blocks you can stand in / walk through */
export function isSolid(id: number): boolean {
  return id !== B.AIR && id !== B.WATER;
}

/* ------------------------------------------------------------------ */
/* Isometric hotbar icon painter                                       */
/* ------------------------------------------------------------------ */
const ICON_SRC: Record<number, { top: HTMLCanvasElement; side: HTMLCanvasElement }> = {
  [B.GRASS]: { top: texGrassTop(), side: texGrassSide() },
  [B.DIRT]: { top: texDirt(), side: texDirt() },
  [B.STONE]: { top: texStone(), side: texStone() },
  [B.LOG]: { top: texLogTop(), side: texLogSide() },
  [B.LEAVES]: { top: texLeaves(), side: texLeaves() },
  [B.SAND]: { top: texSand(), side: texSand() },
  [B.PLANK]: { top: texPlank(), side: texPlank() },
  [B.BRICK]: { top: texBrick(), side: texBrick() },
  [B.GLASS]: { top: texGlass(), side: texGlass() },
};

export function drawBlockIcon(
  canvas: HTMLCanvasElement,
  id: number,
  size: number
): void {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);
  const src = ICON_SRC[id];
  if (!src) return;
  const s = size * 0.72;
  const cx = size / 2;
  const cy = size * 0.13;

  // top face
  ctx.globalAlpha = 1;
  ctx.setTransform(s / 2, s / 4, -s / 2, s / 4, cx, cy);
  ctx.drawImage(src.top, 0, 0, 16, 16, 0, 0, 1, 1);
  // left face
  ctx.globalAlpha = 0.72;
  ctx.setTransform(s / 2, s / 4, 0, s / 2, cx - s / 2, cy + s / 4);
  ctx.drawImage(src.side, 0, 0, 16, 16, 0, 0, 1, 1);
  // right face
  ctx.globalAlpha = 0.5;
  ctx.setTransform(s / 2, -s / 4, 0, s / 2, cx, cy + s / 2);
  ctx.drawImage(src.side, 0, 0, 16, 16, 0, 0, 1, 1);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
}
