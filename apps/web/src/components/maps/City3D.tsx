import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { createCityLook } from "./cityLook";

/**
 * The 3D city behind a map. Each model was built on its map artwork through one fixed "map camera", so a
 * position stored as a percentage of the image (pins, zones, the crew) is a point on the model's ground:
 * `mapCamera` is that camera. Models live in /maps/3d/<name>.glb (Draco) with <name>.json (map camera, roads,
 * smoke sources, start camera) and a folder of textures; see apps/web/public/maps/3d/README.md.
 */
export const CITY_MODELS: Record<string, string> = { dogtown: "dogtown", "neon-city-wca": "wca-v2" };

/** The camera an artwork was traced through: image size and focal length in pixels, pitch in degrees, distance in units. */
interface MapView {
  w: number;
  h: number;
  f: number;
  pitch: number;
  dist: number;
}
/** Layouts without a `map` entry (Dogtown) were traced through this one. */
const FIRST_VIEW: MapView = { w: 1536, h: 1024, f: 1900, pitch: 42, dist: 190 };

function mapCamera({ w, h, f, pitch, dist }: MapView) {
  const cos = Math.cos((pitch * Math.PI) / 180);
  const sin = Math.sin((pitch * Math.PI) / 180);
  const cy = -dist * cos;
  const cz = dist * sin;
  return {
    /** Map percentage → point in the scene, `lift` units above the ground. */
    pctToWorld(xp: number, yp: number, lift = 0, out = new THREE.Vector3()) {
      const up = h / 2 - (yp / 100) * h;
      const t = -cz / (cos * up - sin * f);
      return out.set(((xp / 100) * w - w / 2) * t, lift, -(cy + (cos * f + sin * up) * t));
    },
    /** Ground point in the scene → map percentage. */
    worldToPct(x: number, z: number) {
      const ry = -z - cy;
      const depth = ry * cos + cz * sin;
      return { x: ((w / 2 + (f * x) / depth) / w) * 100, y: ((h / 2 - (f * (ry * sin - cz * cos)) / depth) / h) * 100 };
    },
  };
}

export interface CityZone {
  id: string;
  /** CSS colour. */
  color: string;
  points: [number, number][];
  selected?: boolean;
  /** An unfinished outline: not closed. */
  open?: boolean;
  faint?: boolean;
}
export interface CityBeam {
  x: number;
  y: number;
  color: string;
  height: number;
  dim?: boolean;
}
export type Projector = (x: number, y: number, lift: number) => { x: number; y: number; ok: boolean };
export interface City3DHandle {
  /** Map position under a pointer, on the plane `lift` above the ground. */
  pick: (clientX: number, clientY: number, lift?: number) => { x: number; y: number } | null;
  flyTo: (x: number, y: number, distance?: number) => void;
  home: () => void;
  zoomBy: (factor: number) => void;
}
interface Layout {
  cam: [number, number, number];
  fov: number;
  emit: [number, number, number, string][];
  roads?: { w: number; p: [number, number, number][] }[];
  bridge?: [number, number][];
  bridges?: { w: number; p: [number, number, number][] }[];
  carScale?: number;
  /** 2: merged geometry drawn by `createCityLook`. */
  style?: number;
  map?: MapView;
  /** Outline of the sea, for the water. */
  sea?: [number, number][];
  /** Coloured haze over a quarter: x, y, radius, colour index. */
  mist?: [number, number, number, number][];
}
interface Api {
  zones: (z: CityZone[]) => void;
  beams: (b: CityBeam[]) => void;
  layers: (traffic: boolean, smoke: boolean) => void;
  handle: City3DHandle;
}

/** True when this browser can draw the city at a usable speed (a GPU, not a software rasteriser). */
export function canRender3D(): boolean {
  try {
    const gl = document.createElement("canvas").getContext("webgl2");
    if (!gl) return false;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : "";
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return !/swiftshader|llvmpipe|software/i.test(name);
  } catch {
    return false;
  }
}

const v3 = (p: readonly number[]) => new THREE.Vector3(p[0] ?? 0, p[2] ?? 0, -(p[1] ?? 0));
const TEXTURED = new Set(["corr", "conc", "scrap", "fort", "rock", "fabric", "steel", "plaster", "brick"]);
const GLOW_VERT = "attribute vec3 _glow;varying vec3 vGlow;\n";
const NAN_GUARD = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader: "uniform sampler2D tDiffuse;varying vec2 u;void main(){vec4 c=texture2D(tDiffuse,u);float s=c.r+c.g+c.b;gl_FragColor=(s>=0.&&s<200.)?c:vec4(0.,0.,0.,1.);}",
};

export const City3D = forwardRef<City3DHandle, { model: string; zones: CityZone[]; beams: CityBeam[]; traffic: boolean; smoke: boolean; onFrame: (project: Projector) => void; onUnavailable: () => void; label: string }>(function City3D(
  { model, zones, beams, traffic, smoke, onFrame, onUnavailable, label },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const live = useRef({ zones, beams, traffic, smoke, onFrame, onUnavailable });
  live.current = { zones, beams, traffic, smoke, onFrame, onUnavailable };
  const [progress, setProgress] = useState<number | null>(0);

  useImperativeHandle(ref, () => ({
    pick: (x, y, lift) => api.current?.handle.pick(x, y, lift) ?? null,
    flyTo: (x, y, d) => api.current?.handle.flyTo(x, y, d),
    home: () => api.current?.handle.home(),
    zoomBy: (f) => api.current?.handle.zoomBy(f),
  }));
  // Rebuilt only when the content changes, not on every render of the page.
  const zonesKey = JSON.stringify(zones);
  const beamsKey = JSON.stringify(beams);
  useEffect(() => api.current?.zones(live.current.zones), [zonesKey]);
  useEffect(() => api.current?.beams(live.current.beams), [beamsKey]);
  useEffect(() => api.current?.layers(traffic, smoke), [traffic, smoke]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let dead = false;
    let raf = 0;
    const base = `/maps/3d/${model}`;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phone = matchMedia("(pointer: coarse)").matches;
    const bin: { dispose: () => void }[] = [];
    const keep = <T extends { dispose: () => void }>(x: T) => (bin.push(x), x);
    let cleanup = () => {};

    (async () => {
      const [layout, buffer] = await Promise.all([
        fetch(`${base}.json`).then((r) => (r.ok ? (r.json() as Promise<Layout>) : Promise.reject(new Error("no layout")))),
        (async () => {
          const res = await fetch(`${base}.glb`);
          if (!res.ok || !res.body) throw new Error("no model");
          const total = Number(res.headers.get("content-length")) || 9e6;
          const reader = res.body.getReader();
          const parts: Uint8Array[] = [];
          let got = 0;
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            parts.push(value);
            got += value.length;
            if (!dead) setProgress(Math.min(0.95, got / total));
          }
          return new Blob(parts as BlobPart[]).arrayBuffer();
        })(),
      ]);
      const draco = new DRACOLoader();
      draco.setDecoderPath("/draco/");
      const loader = new GLTFLoader();
      loader.setDRACOLoader(draco);
      const gltf = await loader.parseAsync(buffer, "");
      draco.dispose();
      if (dead) return;

      const renderer = keep(new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }));
      const { pctToWorld, worldToPct } = mapCamera(layout.map ?? FIRST_VIEW);
      const modern = layout.style === 2;
      renderer.toneMapping = modern ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
      renderer.toneMappingExposure = 1.25;
      renderer.shadowMap.enabled = !phone;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      const canvas = renderer.domElement;
      canvas.className = "absolute inset-0 h-full w-full";
      canvas.style.touchAction = "none";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", label);
      el.appendChild(canvas);

      const scene = new THREE.Scene();
      if (!modern) {
        scene.background = new THREE.Color(0x100c18);
        scene.fog = new THREE.Fog(0x100c18, 190, 430);
      }
      const cam = new THREE.PerspectiveCamera(layout.fov, 1, 0.5, 900);
      const ctl = keep(new OrbitControls(cam, canvas));
      Object.assign(ctl, { enableDamping: !still, dampingFactor: 0.08, minDistance: 6, maxDistance: 330, maxPolarAngle: 1.5, screenSpacePanning: false });
      const hemi = modern ? new THREE.HemisphereLight(0x5f78c4, 0x2a1c2c, 0.42) : new THREE.HemisphereLight(0x8ea0d0, 0x3a3230, 1.45);
      const moon = new THREE.DirectionalLight(0xb4c6ff, modern ? 0.8 : 1.7);
      moon.position.set(-70, 110, 55);
      moon.castShadow = !phone;
      moon.shadow.mapSize.set(4096, 4096);
      moon.shadow.bias = -0.0012;
      Object.assign(moon.shadow.camera, { left: -125, right: 125, top: 125, bottom: -125, near: 10, far: 320 });
      scene.add(hemi, moon);

      // Materials: the model carries names, colours and a baked "_glow" (light from every lamp); textures come from the folder.
      const loaderT = new THREE.TextureLoader();
      const aniso = renderer.capabilities.getMaxAnisotropy();
      const tex = (name: string) => {
        const t = keep(loaderT.load(`${base}/${name}.${modern ? "webp" : "jpg"}`));
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.flipY = false;
        t.anisotropy = aniso;
        return t;
      };
      const made = new Map<string, THREE.MeshStandardMaterial>();
      const blink: THREE.MeshStandardMaterial[] = [];
      const shiny: THREE.MeshStandardMaterial[] = [];
      const look = modern ? createCityLook({ tex, keep, mirror: !phone, mist: layout.mist ?? [] }) : null;
      look?.dress(gltf.scene);
      look?.surround(scene, layout.sea ?? []);
      gltf.scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || look) return;
        mesh.castShadow = mesh.receiveShadow = true;
        const src = mesh.material as THREE.MeshStandardMaterial;
        const glow = Boolean(mesh.geometry.attributes._glow);
        const key = src.name + (glow ? "+" : "");
        let m = made.get(key);
        if (!m) {
          m = keep(src.clone());
          made.set(key, m);
          const n = src.name;
          m.metalness = Math.min(m.metalness, 0.15);
          if (TEXTURED.has(n) || n.startsWith("fac_")) m.map = tex(n);
          if (n.startsWith("fac_")) {
            m.emissiveMap = tex(`${n}_e`);
            m.emissive.set(0xffffff);
            m.emissiveIntensity = 1.5;
          }
          if (n.startsWith("ground_")) {
            const g = n === "ground_town" ? "town" : "waste";
            m.map = tex(g);
            m.emissiveMap = tex(`${g}_glow`);
            m.emissive.set(0xffffff);
            m.emissiveIntensity = 1;
          }
          if (m.map) m.color.set(0xffffff);
          if (TEXTURED.has(n) || n.startsWith("paint") || n.startsWith("fac_")) m.vertexColors = Boolean(mesh.geometry.attributes.color);
          if (n === "beacon") blink.push(m);
          if (n === "water" || n === "sea") m.emissive.set(0x0b4a46);
          if (n === "glass" || n === "puddle" || n === "water" || n === "sea") shiny.push(m);
          if (glow) {
            m.onBeforeCompile = (s) => {
              s.vertexShader = GLOW_VERT + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvGlow=_glow;");
              s.fragmentShader = "varying vec3 vGlow;\n" + s.fragmentShader.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow*1.6;");
            };
            m.customProgramCacheKey = () => "glow";
          }
        }
        mesh.material = m;
        bin.push(mesh.geometry);
      });
      scene.add(gltf.scene);
      const parked = gltf.scene.getObjectByName("Traffic");
      const scale = layout.carScale ?? 1;

      // Smoke: soft sprites rising from every stack and vat the model lists.
      const dot = document.createElement("canvas");
      dot.width = dot.height = 64;
      const dc = dot.getContext("2d")!;
      const grad = dc.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, "rgba(255,255,255,.55)");
      grad.addColorStop(0.5, "rgba(255,255,255,.2)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      dc.fillStyle = grad;
      dc.fillRect(0, 0, 64, 64);
      const puff = keep(new THREE.CanvasTexture(dot));
      const smokeG = new THREE.Group();
      const lifeG = new THREE.Group();
      scene.add(smokeG, lifeG);
      const puffs = layout.emit.flatMap(([x, y, z, kind]) => {
        const n = phone || scale < 1 ? 5 : kind === "steam" ? 4 : 12;
        const size = (kind === "steam" ? 0.32 : 1) * (scale < 1 ? 0.55 : 1);
        return Array.from({ length: n }, (_, i) => ({ at: v3([x, y, z]), life: [i / n, ((i * 7) % 12) / 12 - 0.5, size, kind === "toxic" ? 0.85 : kind === "steam" ? 0.35 : 0.7], toxic: kind === "toxic" ? 1 : 0 }));
      });
      const smokeT = { value: 0 };
      if (puffs.length) {
        const g = keep(new THREE.InstancedBufferGeometry());
        const quad = new THREE.PlaneGeometry(1, 1);
        g.index = quad.index;
        g.setAttribute("position", quad.getAttribute("position"));
        g.setAttribute("uv", quad.getAttribute("uv"));
        g.setAttribute("at", new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap((p) => [p.at.x, p.at.y, p.at.z])), 3));
        g.setAttribute("life", new THREE.InstancedBufferAttribute(new Float32Array(puffs.flatMap((p) => p.life)), 4));
        g.setAttribute("toxic", new THREE.InstancedBufferAttribute(new Float32Array(puffs.map((p) => p.toxic)), 1));
        g.instanceCount = puffs.length;
        const m = new THREE.Mesh(
          g,
          keep(
            new THREE.ShaderMaterial({
              transparent: true,
              depthWrite: false,
              uniforms: { t: smokeT, map: { value: puff }, a: { value: new THREE.Color(modern ? 0x4a4148 : 0x77706c) }, b: { value: new THREE.Color(0xb040e0) }, fog: { value: modern ? 0 : 1 }, fogC: { value: new THREE.Color(0x100c18) } },
              vertexShader:
                "attribute vec3 at;attribute vec4 life;attribute float toxic;uniform float t;varying vec2 u;varying float o,d,x;void main(){u=uv;x=toxic;float k=fract(life.x+t*.075);vec3 p=at+vec3(k*k*5.*life.z+life.y*k*2.,k*11.*life.z,-k*1.2+life.y*k);o=life.w*min(1.,k*7.)*pow(1.-k,1.2);vec4 v=viewMatrix*vec4(p,1.);v.xy+=position.xy*(1.6+k*6.5)*life.z;d=-v.z;gl_Position=projectionMatrix*v;}",
              fragmentShader:
                "uniform sampler2D map;uniform vec3 a,b,fogC;uniform float fog;varying vec2 u;varying float o,d,x;void main(){vec4 c=texture2D(map,u);gl_FragColor=vec4(mix(mix(a,b,x)*c.rgb,fogC,fog*smoothstep(190.,430.,d)),c.a*o);}",
            }),
          ),
        );
        m.frustumCulled = false;
        smokeG.add(m);
      }

      // Life: headlights on the roads, people along them (street-scale cities only), drones overhead.
      let seed = 7;
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      type Road = { w: number; p: THREE.Vector3[]; L: number[]; len: number };
      const road = (w: number, pts: readonly (readonly number[])[]): Road => {
        const p = pts.map(v3);
        const L = [0];
        for (let i = 1; i < p.length; i++) L.push((L[i - 1] ?? 0) + p[i]!.distanceTo(p[i - 1]!));
        return { w, p, L, len: L[L.length - 1] ?? 0 };
      };
      const roads = (layout.roads ?? []).map((r) => road(r.w, r.p)).filter((r) => r.len > 12);
      const streets = roads.slice();
      if (layout.bridge) roads.push(road(3, layout.bridge.map((b) => [b[0], b[1], 0.06])));
      for (const b of layout.bridges ?? []) roads.push(road(b.w, b.p));
      const M = new THREE.Matrix4();
      const Q = new THREE.Quaternion();
      const UP = new THREE.Vector3(0, 1, 0);
      const S = new THREE.Vector3(scale, scale, scale);
      const P = new THREE.Vector3();
      const tint = new THREE.Color();
      const onRoad = (r: Road, s: number, side: number, dir: number) => {
        let i = 1;
        while (i < r.L.length - 1 && (r.L[i] ?? 0) < s) i++;
        const a = r.p[i - 1]!;
        const b = r.p[i]!;
        P.lerpVectors(a, b, (s - (r.L[i - 1] ?? 0)) / ((r.L[i] ?? 0) - (r.L[i - 1] ?? 0) || 1));
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const l = Math.hypot(dx, dz) || 1;
        P.x += (-dz / l) * side;
        P.z += (dx / l) * side;
        return Math.atan2(-dz * dir, dx * dir);
      };
      const box = (w: number, h: number, d: number, x: number, y: number, z: number) => keep(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
      const inst = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number) => {
        const m = new THREE.InstancedMesh(geo, keep(mat), n);
        m.frustumCulled = false;
        lifeG.add(m);
        return m;
      };
      const NC = roads.length ? (phone ? 24 : scale < 1 ? 150 : 34) : 0;
      const NW = streets.length && scale === 1 ? (phone ? 60 : 170) : 0;
      const body = inst(box(2.3, 0.42, 0.98, 0, 0.44, 0), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.3 }), NC);
      const head = inst(box(0.05, 0.12, 0.8, 1.16, 0.48, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1.6) }), NC);
      const tail = inst(box(0.05, 0.1, 0.8, -1.16, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.08, 0.05) }), NC);
      const beam = inst(keep(new THREE.PlaneGeometry(4.2, 2).rotateX(-Math.PI / 2).translate(3, 0.14, 0)), new THREE.MeshBasicMaterial({ color: 0xffc890, map: puff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }), NC);
      const cars = Array.from({ length: NC }, (_, i) => ({ r: roads[i % roads.length]!, s: rnd() * 400, v: 2.2 + rnd() * 2.6, d: i & 1 ? 1 : -1 }));
      cars.forEach((_, i) => body.setColorAt(i, tint.setHSL([0, 0.08, 0.55, 0.6, 0.13, 0.85][i % 6]!, i % 4 ? 0.5 : 0.05, 0.12 + rnd() * 0.25)));
      const coat = inst(box(0.17, 0.7, 0.26, 0, 0.35, 0), new THREE.MeshStandardMaterial({ roughness: 0.8 }), NW);
      const face = inst(box(0.13, 0.15, 0.13, 0, 0.78, 0), new THREE.MeshStandardMaterial({ color: 0x6b4630 }), NW);
      const folk = Array.from({ length: NW }, (_, i) => ({ r: streets[i % streets.length]!, s: rnd() * 200, v: 0.35 + rnd() * 0.5, d: rnd() < 0.5 ? 1 : -1, o: 0.35 + rnd() * 0.5, sd: rnd() < 0.5 ? 1 : -1, f: rnd() * 6 }));
      folk.forEach((_, i) => coat.setColorAt(i, tint.setHSL(rnd(), 0.45, 0.1 + rnd() * 0.22)));
      const ND = 9;
      const hull = inst(box(0.9, 0.16, 0.9, 0, 0, 0), new THREE.MeshStandardMaterial({ color: 0x15161c }), ND);
      const eye = inst(box(0.22, 0.16, 0.22, 0, -0.14, 0), new THREE.MeshBasicMaterial(), ND);
      const drones = Array.from({ length: ND }, (_, i) => {
        eye.setColorAt(i, i % 3 ? tint.setRGB(0.2, 2.2, 2.6) : tint.setRGB(3, 0.2, 0.15));
        return { r: 12 + rnd() * 34, h: 17 + rnd() * 13, w: (0.05 + rnd() * 0.09) * (i & 1 ? 1 : -1), a: rnd() * 6, cx: (rnd() - 0.5) * 26, cz: (rnd() - 0.5) * 26 };
      });
      const animate = (dt: number, t: number) => {
        const O = new THREE.Vector3(1, 1, 1);
        cars.forEach((c, i) => {
          c.s = (c.s + c.v * scale * dt) % c.r.len;
          const a = onRoad(c.r, c.d > 0 ? c.s : c.r.len - c.s, c.d * c.r.w * 0.24, c.d);
          M.compose(P, Q.setFromAxisAngle(UP, a), S);
          for (const m of [body, head, tail, beam]) m.setMatrixAt(i, M);
        });
        folk.forEach((f, i) => {
          f.s = (f.s + f.v * dt) % f.r.len;
          const a = onRoad(f.r, f.d > 0 ? f.s : f.r.len - f.s, f.sd * (f.r.w / 2 + f.o), f.d);
          P.y += 0.08 + Math.abs(Math.sin(t * 5 + f.f)) * 0.035;
          M.compose(P, Q.setFromAxisAngle(UP, a), O);
          coat.setMatrixAt(i, M);
          face.setMatrixAt(i, M);
        });
        drones.forEach((d, i) => {
          const a = d.a + t * d.w;
          M.makeTranslation(d.cx + Math.cos(a) * d.r, d.h + Math.sin(t * 0.6 + i) * 0.8, d.cz + Math.sin(a) * d.r);
          hull.setMatrixAt(i, M);
          eye.setMatrixAt(i, (t * 1.5 + i * 0.37) % 1 > 0.35 ? M : M.makeScale(0, 0, 0));
        });
        for (const m of [body, head, tail, beam, coat, face, hull, eye]) m.instanceMatrix.needsUpdate = true;
      };
      animate(0, 0);

      // Zones stand as curtains of light along their borders; beams drop from each pin to the ground.
      const zoneG = new THREE.Group();
      const beamG = new THREE.Group();
      scene.add(zoneG, beamG);
      const curtain = (color: string, strength: number) =>
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          uniforms: { c: { value: new THREE.Color(color) }, k: { value: strength } },
          vertexShader: "varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: "uniform vec3 c;uniform float k;varying float h;void main(){float a=pow(1.-h,2.2)*.55+step(h,.035)*.9;gl_FragColor=vec4(c*a*k,a*k);}",
        });
      const empty = (g: THREE.Group) => {
        for (const o of [...g.children]) {
          const m = o as THREE.Mesh;
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
          g.remove(o);
        }
      };
      const setZones = (list: CityZone[]) => {
        empty(zoneG);
        for (const z of list) {
          if (z.points.length < 2) continue;
          const top = z.selected ? 13 : 8;
          const pos: number[] = [];
          const uv: number[] = [];
          const n = z.open ? z.points.length - 1 : z.points.length;
          for (let i = 0; i < n; i++) {
            const a = pctToWorld(...z.points[i]!, 0.15);
            const b = pctToWorld(...z.points[(i + 1) % z.points.length]!, 0.15);
            pos.push(a.x, a.y, a.z, b.x, b.y, b.z, b.x, top, b.z, a.x, a.y, a.z, b.x, top, b.z, a.x, top, a.z);
            uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
          const m = new THREE.Mesh(g, curtain(z.color, z.selected ? 1.5 : z.faint ? 0.4 : 0.8));
          m.frustumCulled = false;
          zoneG.add(m);
        }
      };
      const setBeams = (list: CityBeam[]) => {
        empty(beamG);
        if (list.length === 0) return;
        const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 1, 0.14).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }), list.length);
        m.frustumCulled = false;
        list.forEach((b, i) => {
          M.compose(pctToWorld(b.x, b.y, 0, P), Q.identity(), new THREE.Vector3(1, b.height, 1));
          m.setMatrixAt(i, M);
          m.setColorAt(i, tint.set(b.color).multiplyScalar(b.dim ? 0.15 : 1.2));
        });
        beamG.add(m);
      };

      const composer = keep(new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: phone ? 0 : 4 })));
      composer.addPass(new RenderPass(scene, cam));
      composer.addPass(new ShaderPass(NAN_GUARD));
      composer.addPass(modern ? new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.6, 0.9) : new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.55, 0.8));
      composer.addPass(new OutputPass());

      // Camera: starts on the artwork's own framing, pulled back until the whole city fits this viewport.
      let move: { p0: THREE.Vector3; t0: THREE.Vector3; p: THREE.Vector3; t: THREE.Vector3; k: number } | null = null;
      // The newer city leaves room for the panels on the right of wide screens.
      const homeView = () => {
        const wide = modern && cam.aspect > 1.4;
        const t = new THREE.Vector3(wide ? 17 : 0, 0, modern ? -4 : 0);
        return { p: v3(layout.cam).multiplyScalar(Math.min(1.7, Math.max(wide ? 1.2 : 1.12, 1.42 / cam.aspect))).add(t), t };
      };
      const go = (p: THREE.Vector3, t: THREE.Vector3) => {
        if (still) {
          cam.position.copy(p);
          ctl.target.copy(t);
        } else move = { p0: cam.position.clone(), t0: ctl.target.clone(), p, t, k: 0 };
      };
      const ray = new THREE.Raycaster();
      const plane = new THREE.Plane(UP, 0);
      const hit = new THREE.Vector3();
      const handle: City3DHandle = {
        pick: (cx, cy, lift = 0) => {
          const r = canvas.getBoundingClientRect();
          ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, 1 - ((cy - r.top) / r.height) * 2), cam);
          plane.constant = -lift;
          if (!ray.ray.intersectPlane(plane, hit)) return null;
          const p = worldToPct(hit.x, hit.z);
          return p.x < 0 || p.x > 100 || p.y < 0 || p.y > 100 ? null : p;
        },
        flyTo: (x, y, d = 46) => {
          const t = pctToWorld(x, y, 2);
          const dir = cam.position.clone().sub(ctl.target).setY(0);
          if (dir.lengthSq() < 1) dir.set(0, 0, 1);
          dir.normalize();
          go(t.clone().add(new THREE.Vector3(dir.x * 0.82, 0.57, dir.z * 0.82).multiplyScalar(d * Math.max(1, 1.1 / cam.aspect))), t);
        },
        home: () => {
          const h = homeView();
          go(h.p, h.t);
        },
        zoomBy: (f) => {
          const off = cam.position.clone().sub(ctl.target);
          go(ctl.target.clone().add(off.multiplyScalar(1 / f).clampLength(ctl.minDistance, ctl.maxDistance)), ctl.target.clone());
        },
      };
      ctl.addEventListener("start", () => (move = null));

      let sharp = phone ? 1.25 : 1.75;
      const size = () => {
        const w = Math.max(1, el.clientWidth);
        const h = Math.max(1, el.clientHeight);
        const dpr = Math.min(devicePixelRatio, sharp);
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
        cam.aspect = w / h;
        cam.updateProjectionMatrix();
      };
      const watch = new ResizeObserver(size);
      watch.observe(el);
      size();
      const h0 = homeView();
      cam.position.copy(h0.p);
      ctl.target.copy(h0.t);
      ctl.update();

      const q = new THREE.Vector3();
      const project: Projector = (x, y, lift) => {
        pctToWorld(x, y, lift, q).project(cam);
        return { x: (q.x * 0.5 + 0.5) * el.clientWidth, y: (0.5 - q.y * 0.5) * el.clientHeight, ok: q.z < 1 && Math.abs(q.x) < 1.15 && Math.abs(q.y) < 1.15 };
      };
      const clock = new THREE.Clock();
      let t = 0;
      let slow = 0;
      const frame = () => {
        const raw = clock.getDelta();
        const dt = Math.min(raw, 0.05);
        t += dt;
        // A machine that cannot hold 30 fps gives up the water's mirror, then sharpness, never motion.
        slow = raw > 0.034 && raw < 0.5 ? slow + raw : Math.max(0, slow - raw);
        if (slow > 3 && (sharp > 0.7 || look)) {
          slow = 0;
          if (!look?.relax() && sharp > 0.7) {
            sharp = sharp > 1 ? 1 : 0.7;
            size();
          }
        }
        if (move) {
          move.k = Math.min(1, move.k + dt / 1.4);
          const e = move.k * move.k * (3 - 2 * move.k);
          cam.position.lerpVectors(move.p0, move.p, e);
          ctl.target.lerpVectors(move.t0, move.t, e);
          if (move.k === 1) move = null;
        }
        ctl.target.x = Math.max(-115, Math.min(115, ctl.target.x));
        ctl.target.z = Math.max(-120, Math.min(75, ctl.target.z));
        ctl.update();
        if (cam.position.y < 1.2) cam.position.y = 1.2;
        if (!still) {
          if (smokeG.visible) smokeT.value = t;
          if (lifeG.visible) animate(dt, t);
          look?.tick(t);
          for (const b of blink) b.emissiveIntensity = 3 + 3 * Math.max(0, Math.sin(t * 2.4));
        }
        composer.render();
        live.current.onFrame(project);
        raf = requestAnimationFrame(frame);
      };

      // One reflection probe of the neon for windows, puddles and water.
      const cube = keep(new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }));
      const probe = new THREE.CubeCamera(1, 600, cube);
      probe.position.set(4, modern ? 15 : 9, 6);
      probe.update(renderer, scene);
      const pmrem = keep(new THREE.PMREMGenerator(renderer));
      const env = keep(pmrem.fromCubemap(cube.texture)).texture;
      look?.reflect(env, cube.texture);
      for (const m of shiny) {
        m.envMap = env;
        m.envMapIntensity = m.name === "glass" ? 1.1 : 2.2;
        m.needsUpdate = true;
      }

      api.current = {
        zones: setZones,
        beams: setBeams,
        layers: (trafficOn, smokeOn) => {
          lifeG.visible = trafficOn;
          smokeG.visible = smokeOn;
          if (parked) parked.visible = !trafficOn;
        },
        handle,
      };
      if (import.meta.env.DEV) {
        // Dev builds only: lets a script place the camera and time real GPU frames.
        Object.assign(window, {
          __city: {
            cam,
            ctl,
            scene,
            stats: () => {
              const gl = renderer.getContext();
              const px = new Uint8Array(4);
              const flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
              renderer.info.autoReset = false;
              renderer.info.reset();
              composer.render();
              flush();
              const { calls, triangles } = renderer.info.render;
              renderer.info.autoReset = true;
              const t0 = performance.now();
              for (let i = 0; i < 60; i++) composer.render();
              flush();
              return { calls, triangles, frameMs: +((performance.now() - t0) / 60).toFixed(2), textures: renderer.info.memory.textures };
            },
          },
        });
      }
      api.current.zones(live.current.zones);
      api.current.beams(live.current.beams);
      api.current.layers(live.current.traffic, live.current.smoke);
      frame();
      renderer.shadowMap.autoUpdate = false;
      setProgress(null);
      cleanup = () => {
        watch.disconnect();
        empty(zoneG);
        empty(beamG);
        // Newest first, so render targets and textures go before the renderer that owns their GPU memory.
        for (const x of bin.reverse()) {
          try {
            x.dispose();
          } catch {
            // Already released with its context.
          }
        }
        renderer.forceContextLoss();
        canvas.remove();
      };
    })().catch(() => {
      if (!dead) live.current.onUnavailable();
    });

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      api.current = null;
      cleanup();
    };
  }, [model]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div ref={host} className="absolute inset-0" data-testid="map-city3d" data-ready={progress === null}>
      {progress !== null && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-bg-0" role="status">
          <span className="font-display text-[0.62rem] tracking-[0.3em] text-cyan">BUILDING THE CITY</span>
          <span className="block h-1 w-48 bg-bg-3">
            <span className="block h-full bg-cyan shadow-[0_0_10px_var(--color-cyan)]" style={{ width: `${Math.round(progress * 100)}%` }} />
          </span>
          <span className="num text-[0.62rem] text-muted">{Math.round(progress * 100)}%</span>
        </div>
      )}
    </div>
  );
});
