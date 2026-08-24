import * as THREE from "three";
import { Noise2D, mulberry32 } from "./noise";
import {
  B,
  BLOCK_MATERIALS,
  NAMES,
  PARTICLE_COLOR,
  PLACEABLE,
  isOpaque,
  isSolid,
} from "./blocks";
import { sfx } from "./audio";

/* ------------------------------------------------------------------ */
export const SIZE = 48;
export const HEIGHT = 34;
export const SEA = 9;
const DAY_LEN = 150; // seconds per full day
const REACH = 6;

export type Phase = "menu" | "playing" | "paused";

export interface Stats {
  mined: number;
  placed: number;
  fps: number;
  x: number;
  y: number;
  z: number;
  day: number;
  clock: string;
  night: boolean;
  counts: number[];
  freeLook: boolean;
}

export interface EngineCallbacks {
  onStats: (s: Stats) => void;
  onSelect: (i: number) => void;
  onPhase: (p: Phase) => void;
  onToast: (text: string, kind: "mine" | "place" | "info") => void;
  onUnderwater: (u: boolean) => void;
}

interface Target {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  id: number;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/* ------------------------------------------------------------------ */
export class MinecraftEngine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private canvas: HTMLCanvasElement;
  private cb: EngineCallbacks;

  private world = new Uint8Array(SIZE * HEIGHT * SIZE);
  private worldMeshes: THREE.InstancedMesh[] = [];
  private boxGeo = new THREE.BoxGeometry(1, 1, 1);
  private waterMat = new THREE.MeshLambertMaterial({
    color: 0x2e6bc4,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  /* player */
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private yaw = 0;
  private pitch = 0;
  private onGround = false;
  private inWater = false;
  private wasInWater = false;
  private stepAcc = 0;

  /* input */
  private keys = new Set<string>();
  private mining = false;
  private placing = false;
  private mineTimer = 0;
  private placeTimer = 0;
  private target: Target | null = null;

  /* state */
  phase: Phase = "menu";
  sel = 0;
  counts = new Array<number>(9).fill(0);
  mined = 0;
  placed = 0;
  private time = DAY_LEN * 0.3; // start mid-morning
  private shake = 0;
  private raf = 0;
  private lastT = performance.now();
  private fpsFrames = 0;
  private fpsTime = 0;
  private fps = 60;
  private statsTimer = 0;
  private menuAngle = 0;
  private underwater = false;
  /** true when pointer lock is unavailable — drag-free mouse look instead */
  freeLook = false;
  private spawnPoint = new THREE.Vector3();

  /* sky */
  private sunLight: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private sunMesh: THREE.Mesh;
  private moonMesh: THREE.Mesh;
  private stars: THREE.Points;
  private starsMat: THREE.PointsMaterial;
  private clouds: { mesh: THREE.Object3D; speed: number }[] = [];
  private fog: THREE.Fog;
  private skyColor = new THREE.Color();
  private highlight: THREE.LineSegments;

  /* particles */
  private readonly PN = 320;
  private pPos: Float32Array;
  private pCol: Float32Array;
  private pVel: Float32Array;
  private pLife: Float32Array;
  private pMax: Float32Array;
  private pBase: Float32Array;
  private pGeo: THREE.BufferGeometry;
  private pCursor = 0;

  private disposers: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement, cb: EngineCallbacks) {
    this.canvas = canvas;
    this.cb = cb;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(
      74,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );
    this.camera.rotation.order = "YXZ";

    this.fog = new THREE.Fog(0x87b4ff, 44, 118);
    this.scene.fog = this.fog;
    this.scene.background = this.skyColor;

    /* lights */
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x5a4a34, 0.6);
    this.scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(0xffffff, 1.1);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const sc = this.sunLight.shadow.camera;
    sc.left = -50;
    sc.right = 50;
    sc.top = 50;
    sc.bottom = -50;
    sc.near = 5;
    sc.far = 260;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.sunLight.target.position.set(SIZE / 2, 0, SIZE / 2);

    /* sun & moon */
    this.sunMesh = new THREE.Mesh(
      new THREE.CircleGeometry(8, 28),
      new THREE.MeshBasicMaterial({ color: 0xffe07c, fog: false })
    );
    this.moonMesh = new THREE.Mesh(
      new THREE.CircleGeometry(5.5, 28),
      new THREE.MeshBasicMaterial({ color: 0xe8eefc, fog: false })
    );
    this.scene.add(this.sunMesh, this.moonMesh);

    /* stars */
    const starPos = new Float32Array(600 * 3);
    const rnd = mulberry32(777);
    for (let i = 0; i < 600; i++) {
      const a = rnd() * Math.PI * 2;
      const e = Math.asin(rnd() * 0.95);
      const r = 230;
      starPos[i * 3] = Math.cos(a) * Math.cos(e) * r;
      starPos[i * 3 + 1] = Math.sin(e) * r + 10;
      starPos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    this.starsMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.7,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      fog: false,
      depthWrite: false,
    });
    this.stars = new THREE.Points(starGeo, this.starsMat);
    this.scene.add(this.stars);

    /* clouds */
    const cloudMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.82,
    });
    const crnd = mulberry32(4242);
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      const puffs = 3 + ((crnd() * 3) | 0);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(this.boxGeo, cloudMat);
        m.scale.set(5 + crnd() * 6, 1.1, 3.5 + crnd() * 4);
        m.position.set((crnd() - 0.5) * 10, 0, (crnd() - 0.5) * 7);
        g.add(m);
      }
      g.position.set(crnd() * 120 - 36, 30 + crnd() * 5, crnd() * 120 - 36);
      this.scene.add(g);
      this.clouds.push({ mesh: g, speed: 1 + crnd() * 1.3 });
    }

    /* block highlight outline */
    this.highlight = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.004, 1.004, 1.004)),
      new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.6 })
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);

    /* particles */
    this.pPos = new Float32Array(this.PN * 3);
    this.pCol = new Float32Array(this.PN * 3);
    this.pVel = new Float32Array(this.PN * 3);
    this.pLife = new Float32Array(this.PN);
    this.pMax = new Float32Array(this.PN);
    this.pBase = new Float32Array(this.PN * 3);
    for (let i = 0; i < this.PN; i++) this.pPos[i * 3 + 1] = -999;
    this.pGeo = new THREE.BufferGeometry();
    this.pGeo.setAttribute("position", new THREE.BufferAttribute(this.pPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.pGeo.setAttribute("color", new THREE.BufferAttribute(this.pCol, 3).setUsage(THREE.DynamicDrawUsage));
    const pMat = new THREE.PointsMaterial({
      size: 0.17,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.scene.add(new THREE.Points(this.pGeo, pMat));

    this.bindInput();
    this.newWorld((Math.random() * 1e9) | 0, false);

    this.lastT = performance.now();
    const loop = () => {
      this.raf = requestAnimationFrame(loop);
      this.tick();
    };
    loop();
  }

  /* ------------------------------------------------------------ */
  /* World                                                         */
  /* ------------------------------------------------------------ */
  private idx(x: number, y: number, z: number) {
    return (y * SIZE + z) * SIZE + x;
  }
  private get(x: number, y: number, z: number): number {
    if (x < 0 || z < 0 || x >= SIZE || z >= SIZE) return B.BEDROCK;
    if (y < 0 || y >= HEIGHT) return B.AIR;
    return this.world[this.idx(x, y, z)];
  }
  private set(x: number, y: number, z: number, id: number) {
    if (x < 0 || z < 0 || x >= SIZE || z >= SIZE || y < 0 || y >= HEIGHT) return;
    this.world[this.idx(x, y, z)] = id;
  }

  newWorld(seed: number, respawn = true) {
    const n = new Noise2D(seed);
    this.world.fill(B.AIR);
    const heights = new Int16Array(SIZE * SIZE);

    for (let x = 0; x < SIZE; x++) {
      for (let z = 0; z < SIZE; z++) {
        const e = n.fbm(x * 0.055, z * 0.055, 4);
        const r = n.fbm(x * 0.014 + 97, z * 0.014 + 97, 2);
        let h = Math.round(3 + e * 15 + r * 6);
        h = Math.max(3, Math.min(HEIGHT - 10, h));
        heights[z * SIZE + x] = h;
        const beach = h <= SEA + 1;
        this.set(x, 0, z, B.BEDROCK);
        for (let y = 1; y <= h; y++) {
          let id: number = B.STONE;
          if (y === h) id = beach ? B.SAND : B.GRASS;
          else if (y >= h - 3) id = beach ? B.SAND : B.DIRT;
          this.set(x, y, z, id);
        }
        for (let y = h + 1; y <= SEA; y++) this.set(x, y, z, B.WATER);
      }
    }

    /* trees */
    const trnd = mulberry32(seed ^ 0x9e3779b9);
    const trees: [number, number][] = [];
    for (let x = 2; x < SIZE - 2; x++) {
      for (let z = 2; z < SIZE - 2; z++) {
        const h = heights[z * SIZE + x];
        if (this.get(x, h, z) !== B.GRASS) continue;
        if (trnd() > 0.02) continue;
        if (trees.some(([tx, tz]) => Math.abs(tx - x) < 3 && Math.abs(tz - z) < 3)) continue;
        trees.push([x, z]);
        const trunk = 4 + ((trnd() * 3) | 0);
        for (let i = 1; i <= trunk; i++) this.set(x, h + i, z, B.LOG);
        for (let dy = trunk - 2; dy <= trunk + 1; dy++) {
          const rad = dy >= trunk ? 1 : 2;
          for (let dx = -rad; dx <= rad; dx++) {
            for (let dz = -rad; dz <= rad; dz++) {
              if (Math.abs(dx) === rad && Math.abs(dz) === rad && trnd() < 0.6) continue;
              const yy = h + dy;
              if (yy >= HEIGHT) continue;
              if (this.get(x + dx, yy, z + dz) === B.AIR)
                this.set(x + dx, yy, z + dz, B.LEAVES);
            }
          }
        }
      }
    }

    /* spawn — centre, on solid ground */
    let sy = HEIGHT - 1;
    while (sy > 1 && !isSolid(this.get(24, sy, 24))) sy--;
    this.spawnPoint.set(24.5, sy + 1.01, 24.5);
    if (respawn) this.respawn();

    this.rebuildMeshes();
  }

  private respawn() {
    this.pos.copy(this.spawnPoint);
    this.vel.set(0, 0, 0);
    this.yaw = Math.PI * 0.25;
    this.pitch = -0.12;
  }

  /* ------------------------------------------------------------ */
  /* Mesh rebuild with face-exposure culling                       */
  /* ------------------------------------------------------------ */
  private rebuildMeshes() {
    for (const m of this.worldMeshes) {
      this.scene.remove(m);
      m.dispose();
    }
    this.worldMeshes = [];

    const buckets = new Map<number, number[]>();
    const water: number[] = [];
    /* out-of-bounds counts as air so world edges show their side faces */
    const nb = (nx: number, ny: number, nz: number): number => {
      if (nx < 0 || nz < 0 || nx >= SIZE || nz >= SIZE || ny < 0 || ny >= HEIGHT)
        return B.AIR;
      return this.world[this.idx(nx, ny, nz)];
    };

    for (let y = 0; y < HEIGHT; y++) {
      for (let z = 0; z < SIZE; z++) {
        for (let x = 0; x < SIZE; x++) {
          const id = this.world[this.idx(x, y, z)];
          if (id === B.AIR) continue;
          if (id === B.WATER) {
            const above = this.get(x, y + 1, z);
            if (above === B.AIR || above === B.GLASS) water.push(x, y, z);
            continue;
          }
          if (
            !isOpaque(nb(x + 1, y, z)) ||
            !isOpaque(nb(x - 1, y, z)) ||
            !isOpaque(nb(x, y + 1, z)) ||
            !isOpaque(nb(x, y - 1, z)) ||
            !isOpaque(nb(x, y, z + 1)) ||
            !isOpaque(nb(x, y, z - 1))
          ) {
            let arr = buckets.get(id);
            if (!arr) {
              arr = [];
              buckets.set(id, arr);
            }
            arr.push(x, y, z);
          }
        }
      }
    }

    const m4 = new THREE.Matrix4();
    buckets.forEach((arr, id) => {
      const count = arr.length / 3;
      const mesh = new THREE.InstancedMesh(
        this.boxGeo,
        BLOCK_MATERIALS[id] as THREE.Material,
        count
      );
      for (let i = 0; i < count; i++) {
        m4.makeTranslation(arr[i * 3] + 0.5, arr[i * 3 + 1] + 0.5, arr[i * 3 + 2] + 0.5);
        mesh.setMatrixAt(i, m4);
      }
      mesh.castShadow = id !== B.GLASS;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.worldMeshes.push(mesh);
    });

    if (water.length) {
      const count = water.length / 3;
      const mesh = new THREE.InstancedMesh(this.boxGeo, this.waterMat, count);
      const q = new THREE.Quaternion();
      const s = new THREE.Vector3(1, 0.88, 1);
      const p = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        p.set(water[i * 3] + 0.5, water[i * 3 + 1] + 0.44, water[i * 3 + 2] + 0.5);
        m4.compose(p, q, s);
        mesh.setMatrixAt(i, m4);
      }
      mesh.receiveShadow = true;
      this.scene.add(mesh);
      this.worldMeshes.push(mesh);
    }
  }

  /* ------------------------------------------------------------ */
  /* Input                                                         */
  /* ------------------------------------------------------------ */
  private bindInput() {
    const on = <K extends keyof WindowEventMap>(
      t: Window,
      ev: string,
      fn: (e: WindowEventMap[K]) => void,
      opts?: AddEventListenerOptions
    ) => {
      t.addEventListener(ev, fn as EventListener, opts);
      this.disposers.push(() => t.removeEventListener(ev, fn as EventListener));
    };
    const onDoc = (ev: string, fn: EventListener, opts?: AddEventListenerOptions) => {
      document.addEventListener(ev, fn, opts);
      this.disposers.push(() => document.removeEventListener(ev, fn));
    };

    on<"keydown">(window, "keydown", (e) => {
      if (this.phase !== "playing") return;
      if (e.code === "Space") e.preventDefault();
      this.keys.add(e.code);
      if (e.code.startsWith("Digit")) {
        const d = parseInt(e.code.slice(5), 10);
        if (d >= 1 && d <= 9) this.selectSlot(d - 1);
      }
      if (e.code === "KeyP") this.pause();
    });
    on<"keyup">(window, "keyup", (e) => this.keys.delete(e.code));
    on<"blur">(window, "blur", () => {
      this.keys.clear();
      this.mining = false;
      this.placing = false;
    });

    const cv = this.canvas;
    cv.addEventListener("mousedown", (e) => {
      if (this.phase !== "playing") return;
      if (e.button === 0) {
        this.mining = true;
        this.mineTimer = 0.24; // first repeat delay
        this.breakBlock();
      } else if (e.button === 2) {
        this.placing = true;
        this.placeTimer = 0.24;
        this.placeBlock();
      }
    });
    this.disposers.push(() => {});
    onDoc("mouseup", () => {
      this.mining = false;
      this.placing = false;
    });
    cv.addEventListener("contextmenu", (e) => e.preventDefault());
    cv.addEventListener("wheel", (e) => {
      if (this.phase !== "playing") return;
      const dir = e.deltaY > 0 ? 1 : -1;
      this.selectSlot((this.sel + dir + 9) % 9);
    }, { passive: true });

    onDoc("mousemove", ((e: MouseEvent) => {
      if (this.phase !== "playing") return;
      if (document.pointerLockElement !== cv && !this.freeLook) return;
      this.yaw -= e.movementX * 0.0023;
      this.pitch -= e.movementY * 0.0023;
      this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch));
    }) as EventListener);

    onDoc("pointerlockchange", () => {
      const locked = document.pointerLockElement === cv;
      if (locked) {
        sfx.unlock();
        sfx.startAmbient();
        this.keys.clear();
        this.setPhase("playing");
      } else if (this.phase === "playing") {
        this.setPhase("paused");
      }
    });

    const onResize = () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener("resize", onResize);
    this.disposers.push(() => window.removeEventListener("resize", onResize));
  }

  private setPhase(p: Phase) {
    if (this.phase === p) return;
    this.phase = p;
    this.cb.onPhase(p);
  }

  selectSlot(i: number) {
    if (i === this.sel) return;
    this.sel = i;
    sfx.select();
    this.cb.onSelect(i);
  }

  play() {
    sfx.unlock();
    if (this.phase === "menu") this.respawn();
    try {
      const r = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (r && typeof r.catch === "function")
        r.catch(() => {
          /* pointer lock unavailable (iframe/sandbox) — play with free mouse look */
          this.freeLook = true;
          this.setPhase("playing");
          this.pushStats();
        });
    } catch {
      this.freeLook = true;
      this.setPhase("playing");
    }
  }

  pause() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    else this.setPhase("paused");
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.disposers.forEach((d) => d());
    sfx.stopAmbient();
    this.renderer.dispose();
  }

  /* ------------------------------------------------------------ */
  /* Interaction                                                   */
  /* ------------------------------------------------------------ */
  private raycast(): Target | null {
    const dir = new THREE.Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    const ox = this.camera.position.x;
    const oy = this.camera.position.y;
    const oz = this.camera.position.z;
    let x = Math.floor(ox);
    let y = Math.floor(oy);
    let z = Math.floor(oz);
    const stepX = dir.x > 0 ? 1 : -1;
    const stepY = dir.y > 0 ? 1 : -1;
    const stepZ = dir.z > 0 ? 1 : -1;
    const tDX = Math.abs(dir.x) < 1e-9 ? Infinity : Math.abs(1 / dir.x);
    const tDY = Math.abs(dir.y) < 1e-9 ? Infinity : Math.abs(1 / dir.y);
    const tDZ = Math.abs(dir.z) < 1e-9 ? Infinity : Math.abs(1 / dir.z);
    let tMX = tDX === Infinity ? Infinity : (stepX > 0 ? x + 1 - ox : ox - x) * tDX;
    let tMY = tDY === Infinity ? Infinity : (stepY > 0 ? y + 1 - oy : oy - y) * tDY;
    let tMZ = tDZ === Infinity ? Infinity : (stepZ > 0 ? z + 1 - oz : oz - z) * tDZ;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    let t = 0;
    for (let i = 0; i < 128; i++) {
      const id = this.get(x, y, z);
      if (id !== B.AIR && id !== B.WATER && i > 0)
        return { x, y, z, nx, ny, nz, id };
      if (tMX < tMY && tMX < tMZ) {
        x += stepX;
        t = tMX;
        tMX += tDX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else if (tMY < tMZ) {
        y += stepY;
        t = tMY;
        tMY += tDY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        z += stepZ;
        t = tMZ;
        tMZ += tDZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
      if (t > REACH) return null;
    }
    return null;
  }

  private breakBlock() {
    const t = this.target;
    if (!t) return;
    if (t.id === B.BEDROCK) {
      sfx.denied();
      this.cb.onToast("سنگ بستر کنده نمی‌شود!", "info");
      return;
    }
    this.set(t.x, t.y, t.z, B.AIR);
    const pi = PLACEABLE.indexOf(t.id);
    if (pi >= 0) this.counts[pi]++;
    this.mined++;
    this.rebuildMeshes();
    sfx.dig(t.id);
    this.shake = Math.min(0.5, this.shake + 0.16);
    this.spawnBurst(t.x + 0.5, t.y + 0.5, t.z + 0.5, PARTICLE_COLOR[t.id] ?? 0xffffff, 16, 3.4);
    if (pi >= 0) this.cb.onToast(`+۱ ${NAMES[t.id]}`, "mine");
  }

  private placeBlock() {
    const t = this.target;
    if (!t) return;
    const cx = t.x + t.nx;
    const cy = t.y + t.ny;
    const cz = t.z + t.nz;
    if (cx < 0 || cz < 0 || cx >= SIZE || cz >= SIZE || cy < 1 || cy >= HEIGHT) return;
    const cur = this.get(cx, cy, cz);
    if (cur !== B.AIR && cur !== B.WATER) return;
    if (this.counts[this.sel] <= 0) {
      sfx.denied();
      this.cb.onToast("اول همین بلوک را بکن تا موجودی بگیری!", "info");
      return;
    }
    /* don't place inside the player */
    const pMinX = this.pos.x - 0.3;
    const pMaxX = this.pos.x + 0.3;
    const pMinY = this.pos.y;
    const pMaxY = this.pos.y + 1.8;
    const pMinZ = this.pos.z - 0.3;
    const pMaxZ = this.pos.z + 0.3;
    if (cx < pMaxX && cx + 1 > pMinX && cy < pMaxY && cy + 1 > pMinY && cz < pMaxZ && cz + 1 > pMinZ)
      return;

    this.set(cx, cy, cz, PLACEABLE[this.sel]);
    this.counts[this.sel]--;
    this.placed++;
    this.rebuildMeshes();
    sfx.place();
    this.spawnBurst(cx + 0.5, cy + 0.5, cz + 0.5, 0xd8d8d8, 7, 2);
  }

  /* ------------------------------------------------------------ */
  /* Particles                                                     */
  /* ------------------------------------------------------------ */
  private spawnBurst(x: number, y: number, z: number, color: number, count: number, speed: number) {
    const col = new THREE.Color(color);
    for (let n = 0; n < count; n++) {
      const i = this.pCursor;
      this.pCursor = (this.pCursor + 1) % this.PN;
      this.pPos[i * 3] = x + (Math.random() - 0.5) * 0.5;
      this.pPos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.5;
      this.pPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.5;
      this.pVel[i * 3] = (Math.random() - 0.5) * speed;
      this.pVel[i * 3 + 1] = Math.random() * speed * 0.9 + 1;
      this.pVel[i * 3 + 2] = (Math.random() - 0.5) * speed;
      const life = 0.45 + Math.random() * 0.4;
      this.pLife[i] = life;
      this.pMax[i] = life;
      const shade = 0.7 + Math.random() * 0.45;
      this.pBase[i * 3] = col.r * shade;
      this.pBase[i * 3 + 1] = col.g * shade;
      this.pBase[i * 3 + 2] = col.b * shade;
    }
  }

  private updateParticles(dt: number) {
    for (let i = 0; i < this.PN; i++) {
      if (this.pLife[i] <= 0) continue;
      this.pLife[i] -= dt;
      if (this.pLife[i] <= 0) {
        this.pPos[i * 3 + 1] = -999;
        this.pCol[i * 3] = 0;
        this.pCol[i * 3 + 1] = 0;
        this.pCol[i * 3 + 2] = 0;
        continue;
      }
      this.pVel[i * 3 + 1] -= 20 * dt;
      this.pPos[i * 3] += this.pVel[i * 3] * dt;
      this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt;
      this.pPos[i * 3 + 2] += this.pVel[i * 3 + 2] * dt;
      const f = this.pLife[i] / this.pMax[i];
      this.pCol[i * 3] = this.pBase[i * 3] * f;
      this.pCol[i * 3 + 1] = this.pBase[i * 3 + 1] * f;
      this.pCol[i * 3 + 2] = this.pBase[i * 3 + 2] * f;
    }
    (this.pGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.pGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  /* ------------------------------------------------------------ */
  /* Simulation                                                    */
  /* ------------------------------------------------------------ */
  private tick() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastT) / 1000);
    this.lastT = now;

    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.5) {
      this.fps = Math.round(this.fpsFrames / this.fpsTime);
      this.fpsFrames = 0;
      this.fpsTime = 0;
    }

    this.updateSky(dt);
    this.updateClouds(dt);
    this.updateParticles(dt);
    this.shake = Math.max(0, this.shake - dt * 2.6);

    if (this.phase === "playing") {
      this.updatePlayer(dt);
      this.target = this.raycast();
      if (this.target) {
        this.highlight.visible = true;
        this.highlight.position.set(
          this.target.x + 0.5,
          this.target.y + 0.5,
          this.target.z + 0.5
        );
      } else {
        this.highlight.visible = false;
      }
      if (this.mining) {
        this.mineTimer -= dt;
        if (this.mineTimer <= 0) {
          this.mineTimer = 0.24;
          this.breakBlock();
        }
      }
      if (this.placing) {
        this.placeTimer -= dt;
        if (this.placeTimer <= 0) {
          this.placeTimer = 0.24;
          this.placeBlock();
        }
      }
    } else if (this.phase === "menu") {
      this.menuAngle += dt * 0.055;
      const cx = SIZE / 2;
      this.camera.position.set(
        cx + Math.cos(this.menuAngle) * 46,
        27 + Math.sin(this.menuAngle * 1.7) * 5,
        cx + Math.sin(this.menuAngle) * 46
      );
      this.camera.lookAt(cx, 7, cx);
      this.highlight.visible = false;
    }

    /* camera from player */
    if (this.phase !== "menu") {
      const sh = this.shake * this.shake;
      this.camera.position.set(
        this.pos.x + (Math.random() - 0.5) * sh,
        this.pos.y + 1.62 + (Math.random() - 0.5) * sh,
        this.pos.z + (Math.random() - 0.5) * sh
      );
      this.camera.rotation.set(this.pitch, this.yaw, 0);
    }

    /* stats throttle */
    this.statsTimer -= dt;
    if (this.statsTimer <= 0) {
      this.statsTimer = 0.25;
      this.pushStats();
    }

    this.renderer.render(this.scene, this.camera);
  }

  private updatePlayer(dt: number) {
    /* --- horizontal wish --- */
    const fwd = (this.keys.has("KeyW") || this.keys.has("ArrowUp") ? 1 : 0) -
      (this.keys.has("KeyS") || this.keys.has("ArrowDown") ? 1 : 0);
    const strafe = (this.keys.has("KeyD") || this.keys.has("ArrowRight") ? 1 : 0) -
      (this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? 1 : 0);
    const sprint = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");

    const feetId = this.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 0.4), Math.floor(this.pos.z));
    const eyeId = this.get(Math.floor(this.pos.x), Math.floor(this.pos.y + 1.5), Math.floor(this.pos.z));
    this.inWater = feetId === B.WATER || eyeId === B.WATER;

    const speed = (sprint && !this.inWater ? 6.4 : 4.35) * (this.inWater ? 0.6 : 1);
    let wx = -Math.sin(this.yaw) * fwd + Math.cos(this.yaw) * strafe;
    let wz = -Math.cos(this.yaw) * fwd - Math.sin(this.yaw) * strafe;
    const wl = Math.hypot(wx, wz);
    if (wl > 0) {
      wx /= wl;
      wz /= wl;
    }
    const acc = this.inWater ? 6 : this.onGround ? 15 : 4.2;
    const k = Math.min(1, acc * dt);
    this.vel.x += (wx * speed - this.vel.x) * k;
    this.vel.z += (wz * speed - this.vel.z) * k;

    /* --- vertical --- */
    const prevVy = this.vel.y;
    if (this.inWater) {
      if (this.keys.has("Space")) this.vel.y = Math.min(this.vel.y + 26 * dt, 3.2);
      else this.vel.y = Math.max(this.vel.y - 10 * dt, -2.3);
    } else {
      this.vel.y -= 25 * dt;
      if (this.vel.y < -46) this.vel.y = -46;
      if (this.keys.has("Space") && this.onGround) {
        this.vel.y = 8.6;
        sfx.jump();
      }
    }

    /* --- integrate & collide per axis --- */
    this.onGround = false;
    this.moveAxis(0, this.vel.x * dt);
    this.moveAxis(2, this.vel.z * dt);
    this.moveAxis(1, this.vel.y * dt);

    /* landing / splash feedback */
    if (this.onGround && prevVy < -7 && !this.inWater) {
      sfx.land(-prevVy);
      this.shake = Math.min(0.6, this.shake + -prevVy / 46);
    }
    if (this.inWater && !this.wasInWater && prevVy < -5) {
      sfx.splash();
      this.spawnBurst(this.pos.x, this.pos.y + 0.6, this.pos.z, 0x6fa8e8, 14, 3);
    }
    this.wasInWater = this.inWater;

    /* footsteps */
    const hSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (this.onGround && hSpeed > 2) {
      this.stepAcc += hSpeed * dt;
      if (this.stepAcc > 2.3) {
        this.stepAcc = 0;
        sfx.step();
      }
    }

    /* fell out of the world */
    if (this.pos.y < -14) {
      this.respawn();
      this.cb.onToast("در حفره افتادی! برگشتی به نقطهٔ شروع", "info");
      sfx.land(14);
    }

    /* underwater overlay */
    const u = eyeId === B.WATER;
    if (u !== this.underwater) {
      this.underwater = u;
      this.fog.near = u ? 4 : 44;
      this.fog.far = u ? 26 : 118;
      this.cb.onUnderwater(u);
    }
  }

  private moveAxis(axis: 0 | 1 | 2, delta: number) {
    if (delta === 0) return;
    const HW = 0.3;
    const H = 1.8;
    if (axis === 0) this.pos.x += delta;
    else if (axis === 1) this.pos.y += delta;
    else this.pos.z += delta;

    const x0 = Math.floor(this.pos.x - HW);
    const x1 = Math.floor(this.pos.x + HW);
    const y0 = Math.floor(this.pos.y);
    const y1 = Math.floor(this.pos.y + H);
    const z0 = Math.floor(this.pos.z - HW);
    const z1 = Math.floor(this.pos.z + HW);

    for (let bx = x0; bx <= x1; bx++) {
      for (let by = y0; by <= y1; by++) {
        for (let bz = z0; bz <= z1; bz++) {
          if (!isSolid(this.get(bx, by, bz))) continue;
          if (axis === 0) {
            this.pos.x = delta > 0 ? bx - HW - 0.001 : bx + 1 + HW + 0.001;
            this.vel.x = 0;
          } else if (axis === 1) {
            if (delta > 0) {
              this.pos.y = by - H - 0.001;
            } else {
              this.pos.y = by + 1;
              this.onGround = true;
            }
            this.vel.y = 0;
          } else {
            this.pos.z = delta > 0 ? bz - HW - 0.001 : bz + 1 + HW + 0.001;
            this.vel.z = 0;
          }
          return;
        }
      }
    }
  }

  /* ------------------------------------------------------------ */
  /* Sky & ambience                                                */
  /* ------------------------------------------------------------ */
  private updateSky(dt: number) {
    if (this.phase !== "paused") this.time += dt;
    const frac = (this.time % DAY_LEN) / DAY_LEN;
    const ang = frac * Math.PI * 2 - Math.PI / 2;
    const sinA = Math.sin(ang);
    const brightness = clamp01((sinA + 0.07) / 0.3);
    const duskF = Math.max(0, 1 - Math.abs(sinA) * 3.4);

    const night = new THREE.Color(0x070b19);
    const day = new THREE.Color(0x7fb3ff);
    const dusk = new THREE.Color(0xff9e5e);
    this.skyColor.copy(night).lerp(day, brightness).lerp(dusk, duskF * 0.45);
    this.fog.color.copy(this.skyColor);

    const center = new THREE.Vector3(SIZE / 2, 10, SIZE / 2);
    const dir = new THREE.Vector3(Math.cos(ang), sinA, 0.32).normalize();
    this.sunLight.position.copy(center).addScaledVector(dir, 90);
    this.sunLight.intensity = 0.12 + 1.15 * brightness;
    this.sunLight.color.copy(new THREE.Color(0xffffff)).lerp(new THREE.Color(0xffc58a), duskF * 0.7);
    this.hemi.intensity = 0.22 + 0.55 * brightness;

    const camP = this.camera.position;
    this.sunMesh.position.copy(camP).addScaledVector(dir, 190);
    this.sunMesh.lookAt(camP);
    this.moonMesh.position.copy(camP).addScaledVector(dir, -190);
    this.moonMesh.lookAt(camP);
    this.stars.position.set(camP.x, 0, camP.z);
    this.starsMat.opacity = clamp01((0.16 - brightness) / 0.16);
  }

  private updateClouds(dt: number) {
    if (this.phase === "paused") return;
    for (const c of this.clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 90) c.mesh.position.x = -42;
    }
  }

  /* ------------------------------------------------------------ */
  private pushStats() {
    const frac = (this.time % DAY_LEN) / DAY_LEN;
    const totalMin = Math.floor(frac * 24 * 60);
    const hh = String(Math.floor(totalMin / 60)).padStart(2, "0");
    const mm = String(totalMin % 60).padStart(2, "0");
    const sinA = Math.sin(frac * Math.PI * 2 - Math.PI / 2);
    this.cb.onStats({
      mined: this.mined,
      placed: this.placed,
      fps: this.fps,
      x: Math.round(this.pos.x),
      y: Math.round(this.pos.y),
      z: Math.round(this.pos.z),
      day: Math.floor(this.time / DAY_LEN) + 1,
      clock: `${hh}:${mm}`,
      night: sinA < 0.05,
      counts: [...this.counts],
      freeLook: this.freeLook,
    });
  }
}
