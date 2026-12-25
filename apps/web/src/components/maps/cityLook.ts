import * as THREE from "three";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

/**
 * How a "style 2" city is drawn. Its model is a handful of meshes merged by material; facades, highway lanes, water and
 * sky have no textures at all but are drawn here from the coordinates the model carries:
 *   facade  uv = window column / storey, uv1 = (seed / 16, quarter + 8 × facade type)
 *   road    uv = metres along / side −1…1, uv1 = (width, neon colour)
 */
export interface CityLook {
  /** Fits the model's meshes with their materials. */
  dress: (root: THREE.Object3D) => void;
  /** Adds sky and water. */
  surround: (scene: THREE.Scene, sea: readonly (readonly number[])[]) => void;
  /** One reflection probe of the neon, for glass, wet streets and gold. */
  reflect: (env: THREE.Texture, cube: THREE.CubeTexture) => void;
  tick: (t: number) => void;
  /** Drops the mirrored second view of the city, for machines that cannot keep up. */
  relax: () => boolean;
}

const HASH = "float h1(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}\n";
const SKY = `vec3 skyCol(vec3 d){float h=d.y;vec3 c=mix(vec3(.019,.0075,.028),vec3(.0016,.0026,.0085),smoothstep(-.04,.36,h));c+=vec3(.030,.008,.034)*exp(-abs(h)*11.)+vec3(.004,.022,.036)*exp(-abs(h)*7.)*smoothstep(.2,1.,dot(normalize(d.xz+1e-4),vec2(.55,-.83)));return c;}\n`;
/** Haze by distance from the city's middle, not from the eye: the land fades into the night the same from any height. */
const HAZE = `{vec3 dv=vW-cameraPosition;float dl=length(dv);float e=smoothstep(100.,205.,length(vW.xz-vec2(0.,-22.)));float hz=(1.-exp(-dl*.0013))*exp(-max(vW.y,0.)*.08)*.55;gl_FragColor.rgb=mix(gl_FragColor.rgb,skyCol(dv/dl),clamp(max(e,hz),0.,1.));}`;

/** Coloured light hanging in the streets of each quarter, strongest at ground level. */
const MIST = "for(int i=0;i<6;i++){vec2 q=(vW.xz-mist[i].xy)/mist[i].z;gl_FragColor.rgb+=mistC[i]*exp(-dot(q,q)*1.6)*exp(-max(vW.y,0.)*.36)*.045;}";

const PALETTE = [
  [1, 0.3, 0.16], [1, 0.5, 0.22], [1, 0.18, 0.16], [1, 0.72, 0.36],
  [1, 0.32, 0.85], [0.8, 0.34, 1], [1, 0.58, 0.8], [1, 0.72, 0.36],
  [1, 0.7, 0.22], [1, 0.82, 0.42], [1, 0.55, 0.16], [1, 0.86, 0.6],
  [0.34, 0.62, 1], [0.55, 0.82, 1], [0.62, 0.8, 1], [1, 0.74, 0.42],
  [0.4, 1, 0.46], [0.66, 1, 0.56], [1, 0.76, 0.42], [0.85, 1, 0.7],
  [1, 0.62, 0.24], [1, 0.48, 0.16], [1, 0.72, 0.36], [1, 0.6, 0.3],
  [1, 0.72, 0.36], [1, 0.8, 0.5], [0.62, 0.8, 1], [0.45, 0.85, 1],
];
const STREET = [[1, 0.1, 0.1], [1, 0.12, 0.62], [1, 0.55, 0.12], [0.14, 0.4, 1], [0.16, 1, 0.3], [1, 0.48, 0.14], [1, 0.52, 0.3]];

const FACADE = `
 float seed=floor(vD.x*16.+.5),code=floor(1.-vD.y+.5),qt=mod(code,8.),st=floor(code/8.+.01);
 vec2 c=vec2(vC.x,1.-vC.y),id=floor(c),f=fract(c),fw=max(fwidth(c),1e-4);float far=smoothstep(.45,1.1,max(fw.x,fw.y));
 vec2 lo=vec2(.20,.24),hi=vec2(.80,.80);
 if(st>3.5){lo=vec2(.08,.20);hi=vec2(.92,.86);}else if(st>2.5){lo=vec2(.24,.05);hi=vec2(.82,.95);}else if(st>1.5){lo=vec2(.06,.07);hi=vec2(.94,.93);}else if(st>.5){lo=vec2(.03,.30);hi=vec2(.97,.84);}
 vec2 m2=smoothstep(lo-fw,lo+fw,f)*(1.-smoothstep(hi-fw,hi+fw,f));float win=m2.x*m2.y;
 if(st>3.5){vec2 g=abs(fract(f*vec2(3.,2.))-.5);win*=1.-(1.-far)*smoothstep(.5-.05-fw.x*3.,.5,max(g.x,g.y));}
 float occ=mix(.10,.46,h1(seed+3.)),fl=h2(vec2(id.y,seed));occ=fl>.95?.85:fl<.16?.03:occ;if(st>3.5)occ=min(.85,occ+.22);
 float r1=h2(id+seed*7.31),r2=h2(id*1.7+seed*3.7+11.),on=step(r1,occ);
 int pi=int(qt)*4;vec3 lc=pal[pi+int(r2*3.99)],av=(pal[pi]+pal[pi+1]+pal[pi+2]+pal[pi+3])*.25;
 vec3 wn=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(wn,cameraPosition-vW)<0.)wn=-wn;
 float near=1.-smoothstep(.05,.22,max(fw.x,fw.y)),room=1.;
 if(near>0.){vec3 v=normalize(vW-cameraPosition);vec3 tx=normalize(cross(vec3(0.,1.,0.),wn));vec3 d=vec3(dot(v,tx)/.2,v.y/.23,max(-dot(v,wn),.02)/.34);d+=vec3(equal(d,vec3(0.)))*1e-4;
  vec2 tt=(step(vec2(0.),d.xy)-f)/d.xy;float tz=1./d.z,tm=min(min(tt.x,tt.y),tz);vec3 p=vec3(f,0.)+d*tm;
  float s=tm==tz?.85-.5*step(p.y,.34+.2*r2):tm==tt.y?(d.y>0.?1.5:.38):.62;s*=1.15-.35*p.z;room=mix(1.,s,near);}
 vec3 lit=pow(lc,vec3(1.45))*(.16+.95*r2*r2*r2)*on*room;
 vec3 wall=vec3(.085,.088,.105)*mix(.45,1.35,h1(seed+9.));wall=mix(wall,wall*vec3(1.25,.98,.82),step(.6,h1(seed+5.)));
 if(st>3.5)wall*=.6;
 wall*=.80+.28*ns(vW.xz*3.+vW.y*1.3)+.10*(1.-far)*h2(vec2(id.y,seed+2.));
 wall*=mix(1.,.72+.28*smoothstep(0.,.10,min(f.y,1.-f.y)),1.-far);
 float shop=step(0.,c.y)*(1.-step(1.7,c.y))*(st>3.5?.0:1.);
 if(shop>0.){float sx=floor(c.x/3.),sf=fract(c.x/3.),sr=h2(vec2(sx,seed+17.));float aa=fw.x/3.;
  float glass=smoothstep(.05-aa,.05+aa,sf)*(1.-smoothstep(.95-aa,.95+aa,sf))*smoothstep(.08,.14,c.y)*(1.-smoothstep(1.12,1.18,c.y));
  float sign=step(.42,sr)*smoothstep(.10,.13,sf)*(1.-smoothstep(.87,.9,sf))*smoothstep(1.26,1.30,c.y)*(1.-smoothstep(1.55,1.6,c.y));
  win=glass;lit=mix(pal[pi+3],lc,.35)*step(.25,sr)*(.55+.55*ns(vec2(c.x*2.3,c.y*3.)+seed))*1.25;
  lit=mix(lit,mix(street[int(qt)],vec3(1.,.85,.6),step(.8,sr))*(.8+.9*step(.35,ns(vec2(c.x*7.,seed)))),sign);win=max(win,sign);}
 float share=(hi.x-lo.x)*(hi.y-lo.y);vec3 em=mix(lit*win,pow(av,vec3(1.3))*occ*share*.40,far*(1.-shop));
 vec3 sg=street[int(qt)];cEmit=em*1.7+(wall+.02)*sg*(1.5*exp(-max(vW.y,0.)*.55)+.10);
 cGlass=mix(win,share,far)*(1.-shop*.6);diffuseColor.rgb=mix(wall,vec3(.018,.022,.030),cGlass);`;

const ROAD = `
 float w=vD.x,code=floor(1.-vD.y+.5),a=1.-vC.y,x=a*w*.5,u=vC.x,ax=abs(x),dir=x>0.?1.:-1.,px=fwidth(x),half_=w*.5;
 diffuseColor.rgb=vec3(.060,.060,.070)*(.8+.4*ns(vec2(u*3.,x*9.)));
 float lw=(half_-.10)*.5,li=floor((ax-.04)/lw),lx=fract((ax-.04)/lw)-.5;
 float mark=(1.-smoothstep(.012,.012+px,abs(ax-.04-lw)))*step(.45,fract(u*1.1))+(1.-smoothstep(.014,.014+px,abs(ax-half_+.05)));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75),clamp(mark,0.,1.)*.75);
 float sp=(li<.5?3.1:2.2),s=u*-dir+uT*sp+li*7.7+dir*3.1,k=floor(s/1.7),q=fract(s/1.7),h=h2(vec2(k,li*2.+dir+5.));
 float car=step(.34,h)*smoothstep(0.,.10,q)*exp(-(1.-q)*(3.2+3.*h))*step(li,1.5);
 float side=exp(-pow(lx*lw/.055,2.));vec3 hl=dir>0.?vec3(1.,.90,.72):vec3(1.,.07,.05);
 vec3 nc=code<1.5?vec3(1.,.10,.60):code<2.5?vec3(.12,.36,1.):code<3.5?vec3(.05,.72,.95):code<4.5?vec3(1.,.50,.10):code<5.5?vec3(.15,1.,.35):vec3(1.,.3,.5);
 cEmit=hl*car*side*2.6+nc*(.10+.75*exp(-(half_-ax)*9.))*.55+hl*.05;cGlass=.55;`;

const WATER_VERT = "uniform mat4 textureMatrix;varying vec4 vR;varying vec3 vW;void main(){vR=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
const WATER_FRAG = `uniform sampler2D tDiffuse;uniform samplerCube env;uniform float uT,mirror;uniform vec3 color;varying vec4 vR;varying vec3 vW;
${HASH}${SKY}
vec2 wave(vec2 p){vec2 o=vec2(0.),d=vec2(.8,.6);float k=.9,a=.5;for(int i=0;i<5;i++){p+=o*.25;o+=d*a*cos(dot(p,d)*k+uT*(.7+k*.35)+float(i)*2.1);d=mat2(.36,.93,-.93,.36)*d;k*=1.83;a*=.72;}return o;}
void main(){vec3 v=vW-cameraPosition;float dist=length(v);v/=dist;vec2 g=wave(vW.xz*1.6)*mix(.75,.12,smoothstep(25.,220.,dist));vec3 n=normalize(vec3(-g.x*.10,1.,-g.y*.10));
 float fr=.10+.90*pow(1.-max(dot(-v,n),0.),3.2);vec3 r;
 if(mirror>.5){vec2 b=vR.xy/vR.w;vec3 s=vec3(0.);float tw=0.;for(int i=0;i<7;i++){float k=float(i)-3.;float wt=1.-abs(k)*.2;vec2 o=vec2(g.x*.010,g.y*.022+k*.0065*(1.+.6*g.y));s+=min(texture2D(tDiffuse,clamp(b+o,.001,.999)).rgb,vec3(3.))*wt;tw+=wt;}r=s/tw;}
 else{vec3 d=reflect(v,n);r=min(textureCube(env,vec3(d.x,abs(d.y)*.6+.03,d.z)).rgb,vec3(2.))*.8;}
 vec3 deep=vec3(.0012,.0050,.0095)+vec3(.0,.0035,.0055)*ns(vW.xz*.05);
 gl_FragColor=vec4(deep+r*clamp(fr*1.6+.26,0.,1.)*vec3(.86,.96,1.),1.);
 ${HAZE}
}`;

export function createCityLook(opts: { tex: (file: string) => THREE.Texture; keep: <T extends { dispose: () => void }>(x: T) => T; mirror: boolean; mist: readonly (readonly number[])[] }): CityLook {
  const { tex, keep } = opts;
  const uT = { value: 0 };
  const shiny: THREE.MeshStandardMaterial[] = [];
  const blink: THREE.MeshBasicMaterial[] = [];
  const pal = { value: PALETTE.map((c) => new THREE.Vector3(...(c as [number, number, number]))) };
  const street = { value: STREET.map((c) => new THREE.Vector3(...(c as [number, number, number]))) };
  const mist = { value: Array.from({ length: 6 }, (_, i) => new THREE.Vector4(opts.mist[i]?.[0] ?? 0, -(opts.mist[i]?.[1] ?? 0), opts.mist[i]?.[2] ?? 1, 0)) };
  const mistC = { value: Array.from({ length: 6 }, (_, i) => (opts.mist[i] ? street.value[opts.mist[i]![3]!]!.clone() : new THREE.Vector3())) };
  let water: { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform>; mirror: Reflector | null } | null = null;

  /** Adds the haze, the baked lamp light and, for facades and roads, the drawing itself to a stock material. */
  const patch = <M extends THREE.Material>(m: M, o: { glow?: number; coded?: boolean; body?: string; detail?: boolean }): M => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uT, mist, mistC, ...(o.body === FACADE ? { pal, street } : {}) });
      const vary = `varying vec3 vW;${o.glow ? "varying vec3 vGlow;" : ""}${o.coded ? "varying vec2 vC;varying vec2 vD;" : ""}\n`;
      s.vertexShader = `${o.glow ? "attribute vec3 _glow;" : ""}${o.coded ? "attribute vec2 aCode;" : ""}${vary}${s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;${o.glow ? "vGlow=_glow;" : ""}${o.coded ? "vC=uv;vD=aCode;" : ""}`)}`;
      let f = `${vary}uniform float uT;uniform vec4 mist[6];uniform vec3 mistC[6];${o.body === FACADE ? "uniform vec3 pal[28];uniform vec3 street[7];" : ""}vec3 cEmit=vec3(0.);float cGlass=0.;\n${HASH}${SKY}${s.fragmentShader}`;
      f = f.replace("#include <fog_fragment>", MIST + HAZE);
      if (o.body) {
        f = f.replace("#include <map_fragment>", `{${o.body}}`);
        f = f.replace("#include <roughnessmap_fragment>", "float roughnessFactor=mix(.82,.16,cGlass);").replace("#include <metalnessmap_fragment>", "float metalnessFactor=.25*cGlass;");
      }
      if (o.detail) f = f.replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb*=.55+.9*ns(vW.xz*2.7)*ns(vW.xz*.9+7.)+.35*ns(vW.xz*9.);");
      if (o.glow || o.body) f = f.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\ntotalEmissiveRadiance+=cEmit${o.glow ? `+diffuseColor.rgb*vGlow*${o.glow.toFixed(2)}` : ""};`);
      s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => JSON.stringify([o.glow, o.coded, o.detail, o.body?.length]);
    return keep(m);
  };
  const std = (p: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(p);
  const mirrorish = (m: THREE.MeshStandardMaterial, k: number) => (shiny.push(m), (m.envMapIntensity = k), m);

  const make = (name: string): THREE.Material => {
    if (name === "facade") return mirrorish(patch(std({}), { glow: 0.85, coded: true, body: FACADE }), 1.6);
    if (name === "road") return mirrorish(patch(std({}), { glow: 1.2, coded: true, body: ROAD }), 0.6);
    if (name === "glow") return patch(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(3.6, 3.6, 3.6) }), {});
    if (name === "beacon") {
      const m = patch(new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.25, 0.15) }), {});
      blink.push(m);
      return m;
    }
    if (name === "gold") return mirrorish(patch(std({ color: 0xffb347, roughness: 0.3, metalness: 0.85 }), { glow: 0.3 }), 2.2);
    if (name === "ground_town") return mirrorish(patch(std({ map: tex("town"), emissiveMap: tex("town_glow"), emissive: 0xffffff, roughness: 0.42 }), {}), 0.5);
    if (name === "ground_waste") {
      const bump = tex("rock").clone();
      bump.repeat.set(34, 34);
      return patch(std({ map: tex("waste"), emissiveMap: tex("waste_glow"), emissive: 0xffffff, color: new THREE.Color(4.2, 3.7, 3.5), roughness: 0.95, bumpMap: keep(bump), bumpScale: 5 }), { detail: true });
    }
    if (name === "paint") return mirrorish(patch(std({ vertexColors: true, roughness: 0.5, metalness: 0.1 }), { glow: 0.95 }), 0.5);
    return patch(std({ map: tex(name), vertexColors: true, roughness: name === "steel" ? 0.55 : 0.85, metalness: name === "steel" ? 0.2 : 0 }), { glow: 0.85 });
  };

  return {
    dress: (root) => {
      const made = new Map<string, THREE.Material>();
      root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const name = (mesh.material as THREE.Material).name.replace(/^m_/, "");
        const code = mesh.geometry.getAttribute("uv1");
        if (code) {
          mesh.geometry.setAttribute("aCode", code);
          mesh.geometry.deleteAttribute("uv1");
        }
        if (!made.has(name)) made.set(name, make(name));
        mesh.material = made.get(name)!;
        mesh.castShadow = !/glow|beacon|ground|road/.test(name);
        mesh.receiveShadow = !/glow|beacon/.test(name);
        keep(mesh.geometry);
      });
    },
    surround: (scene, sea) => {
      const sky = new THREE.Mesh(
        keep(new THREE.SphereGeometry(700, 32, 16)),
        keep(new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: "varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: `varying vec3 d;\n${HASH}${SKY}void main(){vec3 n=normalize(d);vec3 c=skyCol(n);float cl=ns(n.xz/(abs(n.y)+.12)*2.2)*ns(n.xz/(abs(n.y)+.12)*5.+3.);c+=vec3(.016,.007,.020)*cl*smoothstep(0.,.25,n.y);gl_FragColor=vec4(c,1.);}` })),
      );
      sky.frustumCulled = false;
      sky.renderOrder = -1;
      scene.add(sky);
      const shape = new THREE.Shape(sea.map((p) => new THREE.Vector2(p[0], p[1])));
      const geo = keep(new THREE.ShapeGeometry(shape));
      const shader = { name: "Water", uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, env: { value: null }, uT: { value: 0 }, mirror: { value: opts.mirror ? 1 : 0 } }, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG };
      const mesh = opts.mirror ? new Reflector(geo, { shader, textureWidth: 1024, textureHeight: 640, clipBias: 0.002, multisample: 0 }) : new THREE.Mesh(geo, new THREE.ShaderMaterial(shader));
      if (!opts.mirror) (mesh.material as THREE.ShaderMaterial).uniforms.textureMatrix!.value = new THREE.Matrix4();
      keep(mesh.material as THREE.ShaderMaterial);
      if (opts.mirror) {
        keep(mesh as Reflector);
        // The mirrored view is redrawn every frame only while the camera moves, else every fourth.
        const draw = mesh.onBeforeRender;
        const last = new THREE.Matrix4();
        let n = 0;
        mesh.onBeforeRender = (...a) => {
          const cam = a[2];
          if (cam.matrixWorld.equals(last) && n++ % 4) return;
          last.copy(cam.matrixWorld);
          draw.apply(mesh, a);
        };
      }
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = -1.15;
      mesh.frustumCulled = true;
      scene.add(mesh);
      water = { mesh, uniforms: (mesh.material as THREE.ShaderMaterial).uniforms, mirror: opts.mirror ? (mesh as Reflector) : null };
    },
    reflect: (env, cube) => {
      for (const m of shiny) {
        m.envMap = env;
        m.needsUpdate = true;
      }
      if (water) water.uniforms.env!.value = cube;
    },
    tick: (t) => {
      uT.value = t;
      if (water) water.uniforms.uT!.value = t;
      for (const b of blink) b.color.setRGB(2 + 4 * Math.max(0, Math.sin(t * 2.4)), 0.2, 0.12);
    },
    relax: () => {
      if (!water?.mirror) return false;
      water.mirror.onBeforeRender = () => {};
      water.uniforms.mirror!.value = 0;
      water.mirror = null;
      return true;
    },
  };
}
