import * as THREE from 'three';

const TAU = Math.PI * 2;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/* The grow-in timeline, in seconds. The bud stays hidden until the stem
   arrives; inner whorls unfurl first, the outer guard petals last. */
export const TIMELINE = {
  stemEnd: 2.6,    // stem tip reaches the top
  swellStart: 2.0, // bud starts swelling (still hidden)
  budShow: 2.35,   // closed bud + calyx appear at the stem tip
  budEnd: 3.3,     // calyx has finished growing around the bud
  bloomStart: 3.0, // petals begin to unfurl
  bloomEnd: 6.5,   // fully open; breathing / pulse / sway take over
  total: 6.9,
};

function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function clamp01(x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function easeOutSine(x) {
  return Math.sin((x * Math.PI) / 2);
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(x) {
  return 1 - Math.pow(1 - x, 3);
}

function easeOutBack(x, s = 1.4) {
  const c = Math.min(1, x) - 1;
  return 1 + (s + 1) * c * c * c + s * c * c;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ *
 *  A single petal.
 *
 *  Local frame: base at origin, grows along +Y, width along X, the
 *  concave side of the cup faces +Z (radially outward once placed).
 *    - profile(v):  narrow claw at the base, widest above the middle,
 *                   rounding into the rim
 *    - cup(u,v):    cross-section wraps around the flower's axis
 *    - bend(v):     the whole blade leans outward toward the tip
 *    - reflex(v):   the tip of the blade folds back (open outer petals)
 *    - edgeRoll(v): the outer *edges* of the rim curl back like a rose
 *                   petal's rolled lip
 *    - point:       a small cuspidate lift at the very centre of the rim
 *    - edgeMix:     how much crimson reaches the petal (inner = darker)
 *    - rim:         pale translucent lip along the outer edges
 * ------------------------------------------------------------------ */
export function makePetalGeometry({
  height = 0.5,
  fullness = 1.06, // petal width as a multiple of its length
  cup = 0.85,
  reflex = 0.15,
  edgeRoll = 0,
  bend = 0.2,
  twist = 0.12,
  segs = 22,
  point = 0.04,
  edgeMix = 1,
  rim = 0.16,
} = {}) {
  const count = (segs + 1) * (segs + 1);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const indices = [];

  const cBase = new THREE.Color('#110003');
  const cMid = new THREE.Color('#400410');
  const cEdge = new THREE.Color('#880a20');
  const cRim = new THREE.Color('#f02846');
  const tmp = new THREE.Color();

  let p = 0;
  let c = 0;
  let t2 = 0;

  for (let iv = 0; iv <= segs; iv++) {
    const v = iv / segs;
    const profile = Math.pow(Math.sin(Math.PI * Math.pow(v, 0.58)), 0.62);
    const halfW = 0.5 * fullness * height * profile * (0.86 + 0.14 * v);
    const bendZ = bend * height * Math.pow(v, 2.5);
    const flap = smoothstep(0.42, 1, v);
    const reflexZ = reflex * height * flap * flap;
    const rollK = edgeRoll * height * Math.pow(smoothstep(0.5, 1, v), 1.5);
    const pointY = point * height * smoothstep(0.8, 1.0, v);

    for (let iu = 0; iu <= segs; iu++) {
      const u = (iu / segs) * 2 - 1;
      const x = u * halfW;
      const cupZ = cup * halfW * u * u * (0.22 + 0.78 * v);
      const twistZ = twist * halfW * u * v * v;
      // the centre of the rim lifts slightly into the little rose point
      const y = height * v + pointY * Math.exp(-(u * u) / 0.04);

      positions[p++] = x;
      positions[p++] = y;
      positions[p++] = cupZ + bendZ + reflexZ + rollK * u * u + twistZ;

      uvs[t2++] = iu / segs;
      uvs[t2++] = v;

      tmp
        .copy(cBase)
        .lerp(cMid, smoothstep(0.0, 0.52, v))
        .lerp(cEdge, edgeMix * smoothstep(0.38, 0.94, v));
      // pale, almost translucent lip along the outer edge
      const lip = smoothstep(0.76, 1.0, v) * Math.pow(Math.abs(u), 1.4);
      tmp.lerp(cRim, rim * lip);
      // a darker crease down the middle
      tmp.multiplyScalar(1 - 0.28 * Math.exp(-(u * u) / 0.045) * (1 - v));

      colors[c++] = tmp.r;
      colors[c++] = tmp.g;
      colors[c++] = tmp.b;
    }
  }

  for (let iv = 0; iv < segs; iv++) {
    for (let iu = 0; iu < segs; iu++) {
      const a = iv * (segs + 1) + iu;
      const b = a + 1;
      const d = a + segs + 1;
      const e = d + 1;
      indices.push(a, b, e, a, e, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/* ------------------------------------------------------------------ *
 *  Leaf
 * ------------------------------------------------------------------ */
function makeLeafGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.17, 0.13, 0.28, 0.44, 0.11, 0.74);
  shape.bezierCurveTo(0.055, 0.86, 0.02, 0.94, 0, 1.0);
  shape.bezierCurveTo(-0.02, 0.94, -0.055, 0.86, -0.11, 0.74);
  shape.bezierCurveTo(-0.28, 0.44, -0.17, 0.13, 0, 0);

  const geo = new THREE.ShapeGeometry(shape, 22);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cDeep = new THREE.Color('#0f1d10');
  const cLeaf = new THREE.Color('#2c5234');
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    pos.setZ(i, 1.25 * x * x - 0.24 * y * y - 0.05 * Math.abs(x) * y);

    const edge = Math.min(1, Math.abs(x) / 0.25);
    tmp.copy(cDeep).lerp(cLeaf, 0.3 + 0.7 * edge);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ *
 *  Tapered tube (TubeGeometry rings scaled around the curve).
 *  Ring order runs bottom -> top, so an index draw range reveals the
 *  stem progressively from its base upward.
 * ------------------------------------------------------------------ */
function makeStemGeometry(curve, { radius = 0.03, tubular = 96, radial = 10 } = {}) {
  const geo = new THREE.TubeGeometry(curve, tubular, radius, radial, false);
  const pos = geo.attributes.position;
  const perRing = radial + 1;
  const center = new THREE.Vector3();

  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    const taper = 1.5 - 0.62 * t;
    curve.getPointAt(t, center);
    for (let j = 0; j < perRing; j++) {
      const k = i * perRing + j;
      pos.setXYZ(
        k,
        center.x + (pos.getX(k) - center.x) * taper,
        center.y + (pos.getY(k) - center.y) * taper,
        center.z + (pos.getZ(k) - center.z) * taper
      );
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/* ------------------------------------------------------------------ *
 *  The rose
 * ------------------------------------------------------------------ */
export function createRose({ instant = false } = {}) {
  const rand = mulberry32(14022026);
  const group = new THREE.Group();

  const petalMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.52,
    metalness: 0,
    clearcoat: 0.12,
    clearcoatRoughness: 0.62,
    sheen: 0.3,
    sheenRoughness: 0.62,
    sheenColor: new THREE.Color('#c93a4e'),
    envMapIntensity: 0.2,
  });

  /* ---- petals in whorls, golden-angle offset per whorl ----
     A high, tight, dark spiral in the middle; broad guard petals
     rolling back at the outside. `delay` / `openDur` / `swirl`
     describe the closed-bud pose and how each whorl unfurls. */
  const bloom = new THREE.Group();
  group.add(bloom);

  const LAYERS = [
    { count: 5,  radius: 0.006, tilt: 0.00, scale: 0.95, height: 0.32, fullness: 0.96, cup: 1.42, reflex: 0.01, edgeRoll: 0.00, bend: 0.03, twist: 0.26, point: 0.00, y: 0.200, rollZ: 0.04, edgeMix: 0.55, rim: 0.06, delay: 0.00, openDur: 0.52, swirl: 0.42 },
    { count: 8,  radius: 0.016, tilt: 0.04, scale: 0.98, height: 0.35, fullness: 1.02, cup: 1.28, reflex: 0.02, edgeRoll: 0.00, bend: 0.05, twist: 0.20, point: 0.00, y: 0.165, rollZ: 0.06, edgeMix: 0.68, rim: 0.07, delay: 0.06, openDur: 0.55, swirl: 0.46 },
    { count: 13, radius: 0.036, tilt: 0.09, scale: 1.00, height: 0.39, fullness: 1.06, cup: 1.05, reflex: 0.03, edgeRoll: 0.00, bend: 0.07, twist: 0.16, point: 0.00, y: 0.125, rollZ: 0.08, edgeMix: 0.80, rim: 0.09, delay: 0.12, openDur: 0.57, swirl: 0.38 },
    { count: 13, radius: 0.060, tilt: 0.16, scale: 1.00, height: 0.43, fullness: 1.10, cup: 0.86, reflex: 0.05, edgeRoll: 0.02, bend: 0.09, twist: 0.13, point: 0.00, y: 0.075, rollZ: 0.10, edgeMix: 0.90, rim: 0.11, delay: 0.20, openDur: 0.59, swirl: 0.30 },
    { count: 13, radius: 0.085, tilt: 0.26, scale: 1.00, height: 0.47, fullness: 1.12, cup: 0.68, reflex: 0.10, edgeRoll: 0.08, bend: 0.12, twist: 0.11, point: 0.00, y: 0.020, rollZ: 0.12, edgeMix: 0.96, rim: 0.13, delay: 0.28, openDur: 0.61, swirl: 0.22 },
    { count: 13, radius: 0.110, tilt: 0.37, scale: 1.00, height: 0.50, fullness: 1.13, cup: 0.60, reflex: 0.18, edgeRoll: 0.14, bend: 0.15, twist: 0.09, point: 0.00, y: -0.035, rollZ: 0.14, edgeMix: 1.00, rim: 0.12, delay: 0.36, openDur: 0.59, swirl: 0.18 },
  ];

  const petalItems = [];

  LAYERS.forEach((layer, li) => {
    const geo = makePetalGeometry({
      height: layer.height,
      fullness: layer.fullness,
      cup: layer.cup,
      reflex: layer.reflex,
      edgeRoll: layer.edgeRoll,
      bend: layer.bend,
      twist: layer.twist,
      point: layer.point,
      edgeMix: layer.edgeMix,
      rim: layer.rim,
      segs: 22,
    });

    const offset = rand() * TAU + li * GOLDEN * 1.7;

    for (let k = 0; k < layer.count; k++) {
      const theta = offset + (k / layer.count) * TAU + (rand() - 0.5) * 0.07;
      const rFinal = layer.radius * (0.9 + rand() * 0.2);
      const yFinal = layer.y + (rand() - 0.5) * 0.018;

      const holder = new THREE.Group();
      holder.rotation.y = theta;
      holder.position.set(Math.sin(theta) * rFinal, yFinal, Math.cos(theta) * rFinal);

      const mesh = new THREE.Mesh(geo, petalMat);
      const s = layer.scale * (0.94 + rand() * 0.12);
      const sx = s;
      const sy = s * (0.97 + rand() * 0.06);
      const sz = s;
      const rx = layer.tilt + (rand() - 0.5) * 0.08;
      const ry = (rand() - 0.5) * 0.1;
      const rz = (rand() - 0.5) * layer.rollZ;

      holder.add(mesh);
      bloom.add(holder);

      petalItems.push({
        holder,
        mesh,
        theta,
        rFinal,
        y: yFinal,
        sx,
        sy,
        sz,
        rx,
        ry,
        rz,
        // closed bud: every petal wraps upright, a touch inward
        closedRx: -0.17 + layer.tilt * 0.07,
        delay: layer.delay + (rand() - 0.5) * 0.05,
        openDur: layer.openDur,
        swirl: layer.swirl,
      });
    }
  });

  /* ---- sepals: wrapped round the bud, peeling back as it opens ---- */
  const greenMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2a4a31'),
    roughness: 0.74,
    metalness: 0,
    envMapIntensity: 0.3,
    side: THREE.DoubleSide,
  });

  const sepalGeo = makePetalGeometry({
    height: 0.26,
    fullness: 0.42,
    cup: 0.6,
    reflex: 0.45,
    bend: 0.5,
    twist: 0.02,
    segs: 12,
  });

  const sepals = [];

  for (let k = 0; k < 5; k++) {
    const theta = (k / 5) * TAU + 0.4;
    const holder = new THREE.Group();
    holder.rotation.y = theta;
    const m = new THREE.Mesh(sepalGeo, greenMat);
    const rx = 2.35 + (rand() - 0.5) * 0.2;
    const scale = 0.92 + rand() * 0.12;
    m.rotation.x = rx;
    holder.add(m);
    group.add(holder);
    sepals.push({ holder, mesh: m, theta, rx, scale });
  }

  /* ---- stem ---- */
  const STEM_TUBULAR = 96;
  const STEM_RADIAL = 10;

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.03, -2.6, 0.08),
    new THREE.Vector3(0.10, -1.85, 0.03),
    new THREE.Vector3(-0.02, -1.2, -0.02),
    new THREE.Vector3(0.035, -0.55, 0.0),
    new THREE.Vector3(0.0, 0.02, 0.0),
  ]);

  const stemMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#223f2c'),
    roughness: 0.7,
    metalness: 0,
    envMapIntensity: 0.28,
  });

  const stemGeo = makeStemGeometry(stemCurve, {
    radius: 0.032,
    tubular: STEM_TUBULAR,
    radial: STEM_RADIAL,
  });
  const stem = new THREE.Mesh(stemGeo, stemMat);
  const stemIndexCount = stemGeo.index.count;
  const stemSegmentIndices = stemIndexCount / STEM_TUBULAR;
  group.add(stem);

  // soft swelling that rides the growing tip and hides the open tube end
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), stemMat);
  tip.visible = false;
  group.add(tip);

  /* ---- leaves: unfurl as the growing front passes them ---- */
  const leafGeo = makeLeafGeometry();
  const leafMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.64,
    metalness: 0,
    envMapIntensity: 0.26,
    side: THREE.DoubleSide,
  });

  const leafSpots = [
    { t: 0.60, yaw: 0.85, pitch: 1.02, s: 0.62 },
    { t: 0.73, yaw: -1.9, pitch: 1.16, s: 0.52 },
    { t: 0.50, yaw: 3.6, pitch: 0.94, s: 0.40 },
  ];

  const leaves = [];

  for (const spot of leafSpots) {
    const pt = stemCurve.getPointAt(spot.t);
    const holder = new THREE.Group();
    holder.position.copy(pt);
    holder.rotation.y = spot.yaw;
    const leaf = new THREE.Mesh(leafGeo, leafMat);
    leaf.rotation.x = spot.pitch;
    leaf.rotation.z = (rand() - 0.5) * 0.3;
    leaf.scale.setScalar(0.001);
    holder.add(leaf);
    group.add(holder);
    leaves.push({ holder, leaf, at: spot.t, s: spot.s });
  }

  /* ---- thorns ---- */
  const thornMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3a2a1d'),
    roughness: 0.8,
    envMapIntensity: 0.3,
  });
  const thornGeo = new THREE.ConeGeometry(0.013, 0.075, 6);
  thornGeo.translate(0, 0.037, 0);
  const up = new THREE.Vector3(0, 1, 0);
  const thorns = [];

  for (const t of [0.66, 0.8, 0.9]) {
    const pt = stemCurve.getPointAt(t);
    const tangent = stemCurve.getTangentAt(t).normalize();
    const side = new THREE.Vector3(0, 0, 1).cross(tangent).normalize();
    const dir = side.multiplyScalar(1).addScaledVector(tangent, 0.55).normalize();
    const thorn = new THREE.Mesh(thornGeo, thornMat);
    thorn.position.copy(pt);
    thorn.quaternion.setFromUnitVectors(up, dir);
    thorn.scale.setScalar(0.001);
    thorn.visible = false;
    group.add(thorn);
    thorns.push({ mesh: thorn, at: t });
  }

  group.position.y = 0.02;

  /* ---- life: grow in on load, then breathe ---- */
  let age = instant ? TIMELINE.total : 0;
  let started = instant;
  let pulse = 0;

  function applyPose(t) {
    // --- stem grows upward from its base
    const front = easeOutSine(clamp01(age / TIMELINE.stemEnd));
    const rings = Math.ceil(front * STEM_TUBULAR - 1e-6);
    stemGeo.setDrawRange(0, Math.max(0, rings) * stemSegmentIndices);

    const budIn = clamp01((age - TIMELINE.budShow) / (TIMELINE.budEnd - TIMELINE.budShow));
    const showBud = started && age >= TIMELINE.budShow;
    bloom.visible = showBud;

    if (started && front > 0.002 && !showBud) {
      stemCurve.getPointAt(Math.min(front, 0.999), tip.position);
      const ts = 0.85 + 0.15 * front;
      tip.scale.set(ts, ts * 1.15, ts);
      tip.visible = true;
    } else {
      tip.visible = false;
    }

    for (const l of leaves) {
      const k = clamp01((front - l.at) / 0.13);
      l.holder.visible = k > 0;
      if (k > 0) l.leaf.scale.setScalar(l.s * Math.max(0.001, easeOutBack(k, 1.25)));
    }

    for (const th of thorns) {
      const k = clamp01((front - th.at) / 0.055);
      th.mesh.visible = k > 0;
      th.mesh.scale.setScalar(k > 0 ? Math.max(0.001, easeOutBack(k, 1.6)) : 0.001);
    }

    // --- bud swells, then blooms inside-out
    const grow = easeOutCubic(clamp01((age - TIMELINE.swellStart) / (TIMELINE.bloomEnd - TIMELINE.swellStart)));
    const bloomScale = 0.42 + 0.58 * grow;
    const idle = smoothstep(0, 1, clamp01((age - TIMELINE.bloomStart - 0.4) / (TIMELINE.bloomEnd - TIMELINE.bloomStart - 0.4)));

    const bump = pulse > 0 ? Math.sin(Math.PI * Math.min(1, 1 - pulse)) * 0.055 : 0;
    const breathe = Math.sin(t * 0.55) * 0.007 * idle;
    bloom.scale.setScalar(
      bloomScale * (1 + breathe + bump) * (1 + Math.sin(pulse * Math.PI) * 0.04)
    );

    const u = clamp01((age - TIMELINE.bloomStart) / (TIMELINE.bloomEnd - TIMELINE.bloomStart));

    for (const p of petalItems) {
      const open = easeInOutCubic(clamp01((u - p.delay) / p.openDur));
      const rf = lerp(0.34, 1, open);
      p.holder.position.x = Math.sin(p.theta) * p.rFinal * rf;
      p.holder.position.z = Math.cos(p.theta) * p.rFinal * rf;
      p.holder.position.y = p.y;
      p.holder.rotation.y = p.theta + (1 - open) * p.swirl;
      p.mesh.rotation.x = lerp(p.closedRx, p.rx, open);
      p.mesh.rotation.y = p.ry;
      p.mesh.rotation.z = p.rz;
      p.mesh.scale.set(
        p.sx * lerp(0.62, 1, open),
        p.sy * lerp(0.86, 1, open),
        p.sz * lerp(0.9, 1, open)
      );
    }

    for (const s of sepals) {
      const appear = clamp01(budIn / 0.5);
      s.holder.visible = showBud && appear > 0;
      if (appear > 0) {
        // closed: a shortened, gently curved calyx hugs the swelling bud;
        // it lengthens and peels back to droop below the open bloom
        const peel = easeInOutCubic(clamp01((u - 0.14) / 0.5));
        const sc = Math.max(0.001, s.scale * easeOutBack(appear, 1.1));
        s.mesh.scale.set(sc, sc * lerp(0.80, 1, peel), sc * lerp(0.36, 1, peel));
        s.mesh.rotation.x = lerp(0.12, s.rx, peel);
        const sr = lerp(0.090 * (0.45 + 0.55 * appear), 0.07, peel);
        s.holder.position.set(Math.sin(s.theta) * sr, 0.02, Math.cos(s.theta) * sr);
      }
    }

    const sway = started ? 0.3 + 0.7 * idle : 0;
    group.rotation.z = Math.sin(t * 0.33) * 0.012 * sway;
    group.rotation.x = Math.cos(t * 0.26) * 0.008 * sway;
  }

  function start() {
    started = true;
  }

  function triggerPulse() {
    if (age < TIMELINE.bloomEnd) return;
    pulse = 1;
  }

  function update(dt, t) {
    if (started) age = Math.min(TIMELINE.total, age + dt);
    pulse = Math.max(0, pulse - dt * 1.15);
    applyPose(t);
  }

  applyPose(0);

  return {
    group,
    bloom,
    update,
    triggerPulse,
    start,
    get age() { return age; },
    get isBloomed() { return age >= TIMELINE.bloomEnd; },
  };
}
