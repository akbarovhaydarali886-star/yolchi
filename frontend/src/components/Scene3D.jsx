import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer, OrbitControls, PerformanceMonitor, useGLTF } from '@react-three/drei';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Masshtab: 1 birlik ≈ 2,6 metr. Transport nisbatlari haqiqiysiga yaqin.

// ------------------------------------------------------------------ materiallar
const physical = (o) => new THREE.MeshPhysicalMaterial(o);
const standard = (o) => new THREE.MeshStandardMaterial(o);

const MAT = {
  steel: standard({ color: '#8b9096', roughness: 0.38, metalness: 0.85 }),
  railTop: standard({ color: '#c7c9cc', roughness: 0.2, metalness: 1 }),
  concrete: standard({ color: '#a29c92', roughness: 0.95 }),
  ballast: standard({ color: '#7a736b', roughness: 1 }),
  asphalt: standard({ color: '#2d2d2f', roughness: 0.94 }),
  marking: standard({ color: '#ece9e2', roughness: 0.7 }),
  grass: standard({ color: '#7b8450', roughness: 1 }),
  bark: standard({ color: '#5b4636', roughness: 1 }),
  leaf: standard({ color: '#55682f', roughness: 0.95 }),
  poplar: standard({ color: '#4a5c2a', roughness: 0.95 }),
  wood: physical({
    color: '#3b1d12',
    roughness: 0.42,
    clearcoat: 0.7,
    clearcoatRoughness: 0.2,
  }),
  brick: standard({ color: '#c6a47a', roughness: 0.92 }),
  tile: physical({
    color: '#2f8a95',
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  }),
  niche: standard({ color: '#24423f', roughness: 0.6 }),
};

// ------------------------------------------------------------------ geometriya yordamchilari
const col = (hex) => new THREE.Color(hex);
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Barg to'plami: bo'rtiq, notekis sirt (silliq shar emas). */
function foliageGeometry(seed) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, 3).deleteAttribute('normal').deleteAttribute('uv'));
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const a = 1 + seed * 0.37;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n =
      0.16 * Math.sin(v.x * 5.1 * a + v.y * 3.3) * Math.sin(v.z * 4.7 + v.y * 6.1 * a) +
      0.06 * Math.sin(v.x * 11.3 + v.z * 9.7 * a) * Math.cos(v.y * 10.9);
    v.multiplyScalar(1 + n);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}
const leafGeo = (k) => cached(`leaf${k % 4}`, () => foliageGeometry(k % 4));

const geoCache = new Map();
const cached = (key, make) => {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
};

function InstancedBoxes({ size, items, material, castShadow, receiveShadow }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    items.forEach(([x, y, z, ry = 0], i) => {
      o.position.set(x, y, z);
      o.rotation.set(0, ry, 0);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [items]);
  return (
    <instancedMesh ref={ref} args={[undefined, material, items.length]} castShadow={castShadow} receiveShadow={receiveShadow}>
      <boxGeometry args={size} />
    </instancedMesh>
  );
}

// deterministik tasodif — har yuklanishda bir xil manzara
const rnd = (seed) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

// ------------------------------------------------------------------ transport modellari (GLB, CC0)
// Manbalar va litsenziya: public/models/CREDITS.md. Har bir model uzunligi bo'yicha masshtablanadi,
// burni +X tomonga buriladi va g'ildiraklari y=0 ga tushiriladi.
const MODELS = {
  bus: { url: '/models/bus.glb', yaw: Math.PI / 2 },
  train: { url: '/models/train.glb', yaw: Math.PI / 2 },
  plane: { url: '/models/plane.glb', yaw: Math.PI / 2 },
};

function Vehicle({ kind, length, flip = false }) {
  const { scene } = useGLTF(MODELS[kind].url);
  const object = useMemo(() => {
    const model = scene.clone(true);
    model.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    const turn = new THREE.Group();
    turn.rotation.y = MODELS[kind].yaw + (flip ? Math.PI : 0);
    turn.add(model);
    const fit = new THREE.Group();
    fit.add(turn);
    fit.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(fit).getSize(new THREE.Vector3());
    fit.scale.setScalar(length / size.x);
    fit.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(fit);
    const c = box.getCenter(new THREE.Vector3());
    fit.position.set(-c.x, -box.min.y, -c.z);
    const root = new THREE.Group();
    root.add(fit);
    return root;
  }, [scene, kind, length, flip]);
  return <primitive object={object} />;
}

// ------------------------------------------------------------------ yorug'lik
function Lighting({ shadowSize = 9, sun = [8, 12, 6], intensity = 2.6 }) {
  const light = useRef();
  useLayoutEffect(() => {
    light.current?.shadow.camera.updateProjectionMatrix();
  }, [shadowSize]);
  return (
    <>
      <hemisphereLight args={['#dfe8f0', '#8c7556', 0.35]} />
      <directionalLight
        ref={light}
        position={sun}
        intensity={intensity * 1.25}
        color="#fff2df"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-radius={4}
        shadow-blurSamples={8}
        shadow-camera-left={-shadowSize}
        shadow-camera-right={shadowSize}
        shadow-camera-top={shadowSize}
        shadow-camera-bottom={-shadowSize}
        shadow-camera-near={1}
        shadow-camera-far={50}
      />
      <Environment resolution={256} frames={1} environmentIntensity={0.55}>
        <color attach="background" args={['#aebccb']} />
        <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 9, 0]} scale={[18, 18, 1]} />
        <Lightformer form="circle" intensity={7} color="#fff1dc" position={[8, 6, 6]} scale={2.5} />
        <Lightformer form="rect" intensity={1.1} color="#d9c4a4" position={[0, -6, 0]} scale={[24, 24, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#e8eef4" position={[-9, 3, -4]} scale={[12, 3, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#e8eef4" position={[4, 2, -9]} scale={[10, 2, 1]} />
      </Environment>
    </>
  );
}

function Bush({ position, s = 1, seed = 1 }) {
  const parts = useMemo(() => {
    const r = rnd(seed);
    return range(4).map(() => [(r() - 0.5) * 0.5, 0.35 + r() * 0.3, (r() - 0.5) * 0.5, 0.28 + r() * 0.16]);
  }, [seed]);
  return (
    <group position={position} scale={s}>
      <mesh position={[0, 0.18, 0]} material={MAT.bark} castShadow>
        <cylinderGeometry args={[0.03, 0.05, 0.36, 6]} />
      </mesh>
      {parts.map(([x, y, z, r], i) => (
        <mesh key={i} geometry={leafGeo(seed + i)} position={[x, y, z]} scale={r} material={MAT.leaf} castShadow />
      ))}
    </group>
  );
}

function Madrasa() {
  const dome = cached('dome', () => {
    const pts = range(20).map((i) => {
      const t = i / 19;
      const a = t * Math.PI * 0.5;
      // biroz cho'zilgan, qovurg'ali gumbaz silueti
      return new THREE.Vector2(Math.cos(a) * 0.55 * (1 + 0.08 * Math.sin(t * Math.PI)), Math.sin(a) * 0.72);
    });
    const g = new THREE.LatheGeometry(pts, 48);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const ang = Math.atan2(z, x);
      const k = 1 + 0.035 * Math.cos(ang * 16);
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
    g.computeVertexNormals();
    return g;
  });
  return (
    <group>
      <mesh position={[0, 0.5, 0]} material={MAT.brick} castShadow receiveShadow>
        <boxGeometry args={[1.9, 1.0, 1.7]} />
      </mesh>
      {/* peshtoq */}
      <mesh position={[0, 0.85, 0.92]} material={MAT.brick} castShadow>
        <boxGeometry args={[1.0, 1.7, 0.24]} />
      </mesh>
      <mesh position={[0, 0.62, 1.045]} material={MAT.niche}>
        <boxGeometry args={[0.52, 1.0, 0.02]} />
      </mesh>
      <mesh position={[0, 1.12, 1.045]} rotation={[Math.PI / 2, 0, 0]} material={MAT.niche}>
        <cylinderGeometry args={[0.26, 0.26, 0.02, 24, 1, false, Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh position={[0, 1.58, 1.045]} material={MAT.tile}>
        <boxGeometry args={[0.92, 0.1, 0.02]} />
      </mesh>
      <mesh position={[0, 1.16, 0]} material={MAT.brick} castShadow>
        <cylinderGeometry args={[0.56, 0.6, 0.32, 32]} />
      </mesh>
      <mesh position={[0, 1.32, 0]} material={MAT.tile}>
        <cylinderGeometry args={[0.575, 0.575, 0.06, 32]} />
      </mesh>
      <mesh geometry={dome} position={[0, 1.34, 0]} material={MAT.tile} castShadow />
      {[
        [-1.02, -0.92],
        [1.02, -0.92],
        [-1.02, 0.92],
        [1.02, 0.92],
      ].map(([x, z]) => (
        <group key={`${x}${z}`} position={[x, 0, z]}>
          <mesh position={[0, 1.05, 0]} material={MAT.brick} castShadow>
            <cylinderGeometry args={[0.1, 0.14, 2.1, 16]} />
          </mesh>
          <mesh position={[0, 1.7, 0]} material={MAT.tile}>
            <cylinderGeometry args={[0.112, 0.115, 0.14, 16]} />
          </mesh>
          <mesh position={[0, 2.16, 0]} material={MAT.brick}>
            <cylinderGeometry args={[0.13, 0.1, 0.12, 16]} />
          </mesh>
          <mesh position={[0, 2.24, 0]} material={MAT.tile}>
            <sphereGeometry args={[0.1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const onCircle = (group, r, angle, y = 0) => {
  group.position.set(r * Math.cos(angle), y, r * Math.sin(angle));
  group.rotation.y = -angle - Math.PI / 2;
};

function Diorama({ animate }) {
  const bus = useRef();
  const cars = useRef([]);
  const plane = useRef();
  const t = useRef(0);
  const RAIL_R = 4.9;
  const ROAD_R = 3.1;
  // poyezd vagoni ~20 m: 2,2 birlikda rels kengligi (1520 mm) aynan shu masshtabga tushadi
  const CAR = 2.2;
  const carGap = (CAR + 0.05) / RAIL_R;

  const sleepers = useMemo(
    () =>
      range(150).map((i) => {
        const a = (i / 150) * Math.PI * 2;
        return [RAIL_R * Math.cos(a), 0.085, RAIL_R * Math.sin(a), Math.PI / 2 - a];
      }),
    [],
  );
  const dashes = useMemo(
    () =>
      range(36).map((i) => {
        const a = (i / 36) * Math.PI * 2;
        return [ROAD_R * Math.cos(a), 0.012, ROAD_R * Math.sin(a), -a];
      }),
    [],
  );
  const trees = useMemo(() => {
    const r = rnd(5);
    const spots = [
      [2.05, 0.95],
      [-2.0, 1.15],
      [1.55, -1.85],
      [-1.4, -1.95],
      [0.35, 2.25],
      [5.95, 1.5],
      [-5.85, -1.0],
      [3.7, 4.55],
      [-4.0, 4.1],
      [4.3, -4.1],
      [-4.5, -3.7],
      [0.2, -6.0],
      [5.6, -2.6],
      [-5.5, 2.4],
    ];
    return spots.map(([x, z], i) => ({
      x,
      z,
      s: 0.55 + r() * 0.25,
      poplar: i % 3 === 0,
    }));
  }, []);

  useFrame((_, dt) => {
    if (animate) t.current += Math.min(dt, 0.1);
    const k = t.current;
    if (bus.current) onCircle(bus.current, ROAD_R + 0.25, k * 0.3, 0.02);
    cars.current.forEach((c, i) => c && onCircle(c, RAIL_R, k * 0.2 - i * carGap, 0.117));
    if (plane.current) {
      const a = -k * 0.32 + 1.5;
      plane.current.position.set(5.6 * Math.cos(a), 3.5 + Math.sin(k * 0.6) * 0.12, 5.6 * Math.sin(a));
      plane.current.rotation.set(0, -a + Math.PI / 2, 0);
      plane.current.rotateX(-0.22);
    }
  });

  return (
    <group>
      {/* yong'oq daraxtidan tayanch */}
      <mesh position={[0, -0.3, 0]} material={MAT.wood} castShadow receiveShadow>
        <cylinderGeometry args={[6.75, 6.85, 0.55, 96]} />
      </mesh>
      <mesh position={[0, -0.015, 0]} material={MAT.grass} receiveShadow>
        <cylinderGeometry args={[6.6, 6.6, 0.03, 96]} />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.asphalt} receiveShadow>
        <ringGeometry args={[2.62, 3.58, 96]} />
      </mesh>
      {[2.68, 3.52].map((r) => (
        <mesh key={r} position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.marking}>
          <ringGeometry args={[r - 0.012, r + 0.012, 96]} />
        </mesh>
      ))}
      <InstancedBoxes size={[0.03, 0.004, 0.16]} items={dashes} material={MAT.marking} />
      <mesh position={[0, 0.072, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.ballast} receiveShadow>
        <ringGeometry args={[RAIL_R - 0.26, RAIL_R + 0.26, 128]} />
      </mesh>
      <InstancedBoxes size={[0.03, 0.02, 0.28]} items={sleepers} material={MAT.concrete} receiveShadow />
      {[RAIL_R - 0.087, RAIL_R + 0.087].map((r) => (
        <mesh key={r} position={[0, 0.105, 0]} rotation={[-Math.PI / 2, 0, 0]} material={MAT.steel}>
          <torusGeometry args={[r, 0.012, 6, 160]} />
        </mesh>
      ))}
      {trees.map((tr, i) =>
        tr.poplar ? (
          <group key={i} position={[tr.x, 0, tr.z]} scale={tr.s * 0.75}>
            <mesh position={[0, 0.25, 0]} material={MAT.bark} castShadow>
              <cylinderGeometry args={[0.025, 0.04, 0.5, 6]} />
            </mesh>
            <mesh geometry={leafGeo(i)} position={[0, 1.15, 0]} scale={[0.3, 1.05, 0.3]} material={MAT.poplar} castShadow />
          </group>
        ) : (
          <Bush key={i} position={[tr.x, 0, tr.z]} s={tr.s} seed={i + 2} />
        ),
      )}
      <Madrasa />
      <group ref={bus}>
        <Vehicle kind="bus" length={1.45} />
      </group>
      {/* tezyurar poyezdning ikki uchida ham bosh vagon bor */}
      {range(2).map((i) => (
        <group key={i} ref={(el) => (cars.current[i] = el)}>
          <Vehicle kind="train" length={CAR} flip={i === 1} />
        </group>
      ))}
      <group ref={plane}>
        <Vehicle kind="plane" length={1.9} />
      </group>
    </group>
  );
}

// ------------------------------------------------------------------ chipta vitrinasi
// Qaymoq rangli 3D chipta sekin aylanadi, ustida o'z transporti turadi.
const TK = { W: 8.4, D: 3.6, thick: 0.07, bevel: 0.018, r: 0.3, notch: 0.24 };
TK.stubX = TK.W / 2 - 2.1; // perforatsiya chizig'i (o'ngda yirtiladigan qism)
TK.top = TK.thick + TK.bevel * 2;

const TICKETS = {
  bus: {
    head: '#5a2a1b',
    label: 'Avtobus chiptasi',
    from: 'Toshkent',
    to: 'Samarqand',
    time: '08:30',
    seat: '14',
    extra: 'Reys 105',
    price: "95 000 so'm",
  },
  train: {
    head: '#5a2a1b',
    label: 'Poyezd chiptasi',
    from: 'Toshkent',
    to: 'Buxoro',
    time: '07:28',
    seat: '21',
    extra: '3-vagon',
    price: "320 000 so'm",
  },
  plane: {
    head: '#5a2a1b',
    label: 'Bort chiptasi',
    from: 'Toshkent',
    to: 'Istanbul',
    time: '09:15',
    seat: '12A',
    extra: 'Reys YL 271',
    price: "3 900 000 so'm",
  },
};

function ticketShape() {
  const { W, D, r, notch, stubX } = TK;
  const x0 = -W / 2;
  const x1 = W / 2;
  const y0 = -D / 2;
  const y1 = D / 2;
  const sh = new THREE.Shape();
  sh.moveTo(x0 + r, y0);
  sh.lineTo(stubX - notch, y0);
  sh.absarc(stubX, y0, notch, Math.PI, 0, true); // pastki o'yiq
  sh.lineTo(x1 - r, y0);
  sh.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false);
  sh.lineTo(x1, y1 - r);
  sh.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false);
  sh.lineTo(stubX + notch, y1);
  sh.absarc(stubX, y1, notch, 0, Math.PI, true); // yuqori o'yiq
  sh.lineTo(x0 + r, y1);
  sh.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false);
  sh.lineTo(x0, y0 + r);
  sh.absarc(x0 + r, y0 + r, r, Math.PI, Math.PI * 1.5, false);
  return sh;
}

function ticketGeometry() {
  const { W, D, thick, bevel } = TK;
  const g = new THREE.ExtrudeGeometry(ticketShape(), {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 18,
  });
  // tekstura butun chipta yuzasiga cho'zilsin
  const p = g.attributes.position;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (p.getX(i) + W / 2) / W;
    uv[i * 2 + 1] = (p.getY(i) + D / 2) / D;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.translate(0, 0, bevel);
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}

const tomorrow = () => {
  const d = new Date(Date.now() + 864e5);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
};

function drawTicket(ctx, w, h, t) {
  const disp = '"Barlow Semi Condensed", "Arial Narrow", sans-serif';
  const body = 'Onest, Arial, sans-serif';
  const stub = ((TK.stubX + TK.W / 2) / TK.W) * w;
  const r = rnd(42);
  // qog'oz
  ctx.fillStyle = '#f5ecdc';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(90,60,30,${0.02 + r() * 0.04})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
  // sarlavha tasmasi
  ctx.fillStyle = t.head;
  ctx.fillRect(0, 0, w, 150);
  ctx.fillStyle = '#f5ecdc';
  ctx.font = `700 96px ${disp}`;
  ctx.textBaseline = 'middle';
  ctx.fillText("Yo'lchi", 70, 78);
  ctx.font = `500 46px ${body}`;
  ctx.textAlign = 'right';
  ctx.fillText(t.label, stub - 60, 80);
  ctx.textAlign = 'left';
  // maydonlar
  const fields = [
    ['Sana', tomorrow()],
    ["Jo'nash", t.time],
    ['Joy', t.seat],
    ['Narx', t.price],
  ];
  const fw = (stub - 140) / fields.length;
  fields.forEach(([k, v], i) => {
    const x = 70 + i * fw;
    ctx.fillStyle = '#5e5149';
    ctx.font = `500 36px ${body}`;
    ctx.fillText(k, x, 210);
    ctx.fillStyle = '#141110';
    ctx.font = `700 62px ${disp}`;
    ctx.fillText(v, x, 268);
  });
  // yo'nalish
  ctx.fillStyle = '#141110';
  ctx.font = `700 150px ${disp}`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${t.from} → ${t.to}`, 66, h - 80);
  ctx.fillStyle = '#5e5149';
  ctx.font = `500 38px ${body}`;
  ctx.fillText(t.extra, 70, h - 250);
  // perforatsiya
  ctx.strokeStyle = 'rgba(20,17,16,0.45)';
  ctx.setLineDash([18, 16]);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(stub, 40);
  ctx.lineTo(stub, h - 40);
  ctx.stroke();
  ctx.setLineDash([]);
  // yirtiladigan qism: joy va shtrix-kod
  const sx = stub + 60;
  ctx.fillStyle = '#5e5149';
  ctx.font = `500 36px ${body}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('Joy', sx, 210);
  ctx.fillStyle = t.head;
  ctx.font = `700 170px ${disp}`;
  ctx.fillText(t.seat, sx - 6, 330);
  let x = sx;
  const bw = w - 70 - sx;
  ctx.fillStyle = '#141110';
  while (x < sx + bw) {
    const k = 3 + Math.floor(r() * 9);
    if (r() > 0.4) ctx.fillRect(x, h - 330, k, 230);
    x += k + 3;
  }
  ctx.font = `500 32px ${body}`;
  ctx.fillText(`YL-${4800 + Math.floor(r() * 199)}`, sx, h - 60);
}

const ticketTextures = {};
function getTicketTexture(kind) {
  if (ticketTextures[kind]) return ticketTextures[kind];
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = Math.round((2048 * TK.D) / TK.W);
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const paintIt = () => {
    drawTicket(ctx, c.width, c.height, TICKETS[kind]);
    tex.needsUpdate = true;
  };
  paintIt();
  // shriftlar yuklangach qayta chizamiz
  document.fonts?.ready.then(() =>
    Promise.all([document.fonts.load('700 100px "Barlow Semi Condensed"'), document.fonts.load('500 40px Onest')]).then(
      paintIt,
      () => {},
    ),
  );
  ticketTextures[kind] = tex;
  return tex;
}

function Ticket({ kind }) {
  const geom = cached('ticket', ticketGeometry);
  const mat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: getTicketTexture(kind),
        roughness: 0.55,
        clearcoat: 0.35,
        clearcoatRoughness: 0.4,
      }),
    [kind],
  );
  return <mesh geometry={geom} material={mat} castShadow receiveShadow />;
}

// 20 metrli vagon 3,7 birlik: rels kengligi 1520 mm -> 0,28 birlik
const TRAIN_CAR = 3.7;
const RAIL_HALF = 0.14;
const RAIL_TOP = 0.065;

function TrainOnRails() {
  const sleepers = useMemo(() => range(52).map((i) => [-3.95 + i * 0.155, 0.015, 0]), []);
  return (
    <group>
      <InstancedBoxes size={[0.06, 0.03, 0.52]} items={sleepers} material={MAT.concrete} castShadow receiveShadow />
      {[RAIL_HALF, -RAIL_HALF].map((z) => (
        <group key={z}>
          <mesh position={[0, 0.0475, z]} material={MAT.steel} castShadow>
            <boxGeometry args={[8.1, 0.035, 0.022]} />
          </mesh>
          <mesh position={[0, RAIL_TOP - 0.002, z]} material={MAT.railTop}>
            <boxGeometry args={[8.1, 0.004, 0.024]} />
          </mesh>
        </group>
      ))}
      <group position={[TRAIN_CAR / 2 + 0.02, RAIL_TOP, 0]}>
        <Vehicle kind="train" length={TRAIN_CAR} />
      </group>
      <group position={[-TRAIN_CAR / 2 - 0.02, RAIL_TOP, 0]}>
        <Vehicle kind="train" length={TRAIN_CAR} flip />
      </group>
    </group>
  );
}

function Hover({ animate, children, y }) {
  const ref = useRef();
  useFrame(({ clock }) => {
    if (!animate || !ref.current) return;
    const t = clock.elapsedTime;
    ref.current.position.y = y + Math.sin(t * 1.3) * 0.08;
    ref.current.rotation.z = Math.sin(t * 0.9) * 0.03;
    ref.current.rotation.x = Math.sin(t * 0.7 + 1) * 0.04;
  });
  return (
    <group ref={ref} position={[0, y, 0]}>
      {children}
    </group>
  );
}

function TicketShowcase({ kind, animate }) {
  const spin = useRef();
  useFrame((_, dt) => {
    if (animate && spin.current) spin.current.rotation.y += Math.min(dt, 0.1) * 0.42;
  });
  return (
    <group>
      <group ref={spin} rotation={[0, -0.55, 0]}>
        <Ticket kind={kind} />
        {kind === 'bus' && (
          <group position={[-0.95, TK.top, 0.05]}>
            <Vehicle kind="bus" length={5.6} />
          </group>
        )}
        {kind === 'train' && (
          <group position={[0, TK.top, 0]}>
            <TrainOnRails />
          </group>
        )}
        {kind === 'plane' && (
          <Hover animate={animate} y={TK.top + 1.1}>
            <Vehicle kind="plane" length={6.2} />
          </Hover>
        )}
      </group>
      <ContactShadows position={[0, -0.45, 0]} scale={14} blur={2.6} far={3} opacity={0.5} resolution={256} color="#1a0d07" />
    </group>
  );
}

// ------------------------------------------------------------------ kanvas
const SHOWCASE = {
  camera: [0, 5.4, 10.2],
  fov: 32,
  target: [0, 0.75, 0],
  shadow: 5.5,
  sun: [4, 10, 5],
};
const SETUPS = {
  diorama: {
    camera: [0, 8.6, 13.6],
    fov: 40,
    target: [0, 0.4, 0],
    shadow: 8,
    sun: [7, 12, 5],
  },
  bus: SHOWCASE,
  train: SHOWCASE,
  plane: { ...SHOWCASE, camera: [0, 5.8, 10.6], target: [0, 1.25, 0] },
};

// 60 FPS uchun: piksel zichligi 1,5 dan oshmaydi; kadrlar sekinlashsa avtomatik 1 ga tushadi.
// Sahna ekranda ko'rinmasa (active=false) kadr chizish to'xtaydi.
export default function Scene3D({ kind = 'diorama', animate = true, active = true, interactive = true }) {
  const s = SETUPS[kind];
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.5));
  // VSM soyalari yumshoq va dasturiy WebGL'da ham ishlaydi
  return (
    <Canvas
      shadows="variance"
      dpr={dpr}
      camera={{ position: s.camera, fov: s.fov, near: 0.1, far: 400 }}
      frameloop={animate && active ? 'always' : 'demand'}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
    >
      <PerformanceMonitor onDecline={() => setDpr(1)} flipflops={2} onFallback={() => setDpr(1)} />
      <Lighting shadowSize={s.shadow} sun={s.sun} />
      {kind === 'diorama' && <Diorama animate={animate} />}
      {kind !== 'diorama' && <TicketShowcase kind={kind} animate={animate} />}
      {interactive && (
        <OrbitControls
          target={s.target}
          enableZoom={false}
          enablePan={false}
          enableDamping
          minPolarAngle={0.45}
          maxPolarAngle={kind === 'diorama' ? 1.25 : 1.35}
          minAzimuthAngle={s.az ? s.az[0] : -Infinity}
          maxAzimuthAngle={s.az ? s.az[1] : Infinity}
        />
      )}
    </Canvas>
  );
}
