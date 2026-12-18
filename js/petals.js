import * as THREE from 'three';
import { makePetalGeometry } from './rose.js';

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

function softDotTexture() {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255,255,255,1)');
  g.addColorStop(0.22, 'rgba(255,236,228,0.8)');
  g.addColorStop(0.55, 'rgba(255,170,182,0.2)');
  g.addColorStop(1.0, 'rgba(255,150,170,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* ------------------------------------------------------------------ *
 *  Loose petals drifting down, one draw call.
 * ------------------------------------------------------------------ */
export function createFallingPetals({ count = 34 } = {}) {
  const rand = mulberry32(90210);

  const geo = makePetalGeometry({
    height: 0.2,
    fullness: 0.9,
    cup: 0.55,
    reflex: 0.14,
    bend: 0.4,
    twist: 0.28,
    segs: 8,
  });

  const mat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.55,
    metalness: 0,
    sheen: 0.35,
    sheenRoughness: 0.65,
    sheenColor: new THREE.Color('#c93a4e'),
    envMapIntensity: 0.2,
    transparent: true,
    opacity: 0,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.visible = false;

  const items = [];
  const dummy = new THREE.Object3D();

  function respawn(p, initial) {
    const a = rand() * Math.PI * 2;
    const r = 0.3 + rand() * 0.95;
    p.x = Math.cos(a) * r;
    p.z = Math.sin(a) * r * 0.8 - 0.15;
    p.y = initial ? -1.2 + rand() * 2.7 : 1.45 + rand() * 0.8;
    p.vy = 0.055 + rand() * 0.09;
    p.sway = 0.12 + rand() * 0.24;
    p.freq = 0.35 + rand() * 0.5;
    p.phase = rand() * Math.PI * 2;
    p.rx = (rand() - 0.5) * 1.2;
    p.ry = (rand() - 0.5) * 1.4;
    p.rz = (rand() - 0.5) * 1.2;
    p.xr = (rand() - 0.5) * 1.1;
    p.yr = (rand() - 0.5) * 0.9;
    p.zr = (rand() - 0.5) * 1.1;
    p.scale = 0.55 + rand() * 0.45;
  }

  for (let i = 0; i < count; i++) {
    const p = {};
    respawn(p, true);
    items.push(p);
  }

  // little burst of petals shaken loose when the rose is tapped
  function burst(n = 6) {
    for (let k = 0; k < n; k++) {
      const p = items[Math.floor(rand() * count)];
      const a = rand() * Math.PI * 2;
      const r = 0.15 + rand() * 0.45;
      p.x = Math.cos(a) * r;
      p.z = Math.sin(a) * r * 0.7 + 0.15;
      p.y = 0.25 + rand() * 0.35;
      p.vy = 0.07 + rand() * 0.1;
      p.rx = rand() * Math.PI;
      p.ry = rand() * Math.PI;
      p.rz = rand() * Math.PI;
    }
  }

  function update(dt, t, active = true) {
    for (let i = 0; i < count; i++) {
      const p = items[i];
      if (active) {
        p.y -= p.vy * dt;
        p.x += Math.sin(t * p.freq + p.phase) * p.sway * dt;
        p.z += Math.cos(t * p.freq * 0.7 + p.phase) * p.sway * 0.5 * dt;
        p.rx += p.xr * dt;
        p.ry += p.yr * dt;
        p.rz += p.zr * dt;
        if (p.y < -2.3) respawn(p, false);
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rx, p.ry, p.rz);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // 0 = hidden, 1 = fully present (faded in as the rose opens)
  function setFade(k) {
    mat.opacity = k;
    mesh.visible = k > 0.002;
  }

  return { mesh, update, burst, setFade };
}

/* ------------------------------------------------------------------ *
 *  Dust motes that bloom into visibility when they pass the glow.
 * ------------------------------------------------------------------ */
export function createDust({ count = 300 } = {}) {
  const rand = mulberry32(777);
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (rand() - 0.5) * 7.5;
    positions[i * 3 + 1] = -1.6 + rand() * 5.0;
    positions[i * 3 + 2] = (rand() - 0.5) * 5.5 - 0.5;
    seeds[i * 3 + 0] = rand() * Math.PI * 2; // phase
    seeds[i * 3 + 1] = 0.03 + rand() * 0.07; // rise speed
    seeds[i * 3 + 2] = 0.5 + rand() * 1.2;   // sway
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const mat = new THREE.PointsMaterial({
    size: 0.055,
    map: softDotTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    color: new THREE.Color('#ffd7cf'),
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.visible = false;

  const base = positions.slice();
  const posAttr = geo.attributes.position;

  function update(dt, t, active = true) {
    if (!active) return;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const phase = seeds[i3];
      const rise = seeds[i3 + 1];
      const sway = seeds[i3 + 2];

      let y = base[i3 + 1] + ((t * rise) % 5.4);
      if (y > 3.6) y -= 5.4;

      posAttr.setXYZ(
        i,
        base[i3] + Math.sin(t * 0.22 * sway + phase) * 0.28,
        y,
        base[i3 + 2] + Math.cos(t * 0.17 * sway + phase) * 0.2
      );
    }
    posAttr.needsUpdate = true;
  }

  function setFade(k) {
    mat.opacity = 0.5 * k;
    points.visible = k > 0.002;
  }

  return { points, update, setFade };
}
