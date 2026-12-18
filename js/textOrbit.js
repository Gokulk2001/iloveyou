import * as THREE from 'three';

const _p = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _center = new THREE.Vector3(0, 0.06, 0);

/**
 * Phrases orbit the rose on an ellipse that lives in *camera space*.
 * That keeps the halo facing you no matter how the camera is dragged,
 * while DOM text stays razor sharp on every device and every script.
 * Depth (closer = larger / brighter) still comes from real 3D placement.
 */
export class TextOrbit {
  constructor(container, languages, { maxSlots = 14, startIndex = 1 } = {}) {
    this.container = container;
    this.languages = languages;
    this.maxSlots = maxSlots;
    this.activeCount = maxSlots;
    this.pointer = startIndex;
    this.spin = 0;
    this.centerY = 0.06;
    this.slots = [];

    for (let i = 0; i < maxSlots; i++) {
      const el = document.createElement('div');
      el.className = 'orbit-phrase';
      const span = document.createElement('span');
      el.appendChild(span);
      container.appendChild(el);

      const slot = { el, span, angle: (i / maxSlots) * Math.PI * 2, wasBack: false, halfW: 40 };
      this.assign(slot);
      this.slots.push(slot);
    }
  }

  setCount(n) {
    this.activeCount = Math.max(4, Math.min(n, this.maxSlots));
    for (let i = 0; i < this.slots.length; i++) {
      this.slots[i].el.style.display = i < this.activeCount ? '' : 'none';
      this.slots[i].angle = (i / this.activeCount) * Math.PI * 2;
    }
  }

  remeasure() {
    for (const s of this.slots) s.halfW = (s.el.offsetWidth || 80) / 2;
  }

  assign(slot) {
    const lang = this.languages[this.pointer % this.languages.length];
    this.pointer++;
    slot.span.textContent = lang.phrase;
    slot.el.dir = lang.rtl ? 'rtl' : 'ltr';
    // measured while styled but transparent-to-the-eye; cheap and only on reuse
    slot.halfW = (slot.el.offsetWidth || 80) / 2;
  }

  update(camera, time, dt, { active = true } = {}) {
    camera.updateMatrixWorld();
    _right.setFromMatrixColumn(camera.matrixWorld, 0);
    _up.setFromMatrixColumn(camera.matrixWorld, 1);
    _fwd.setFromMatrixColumn(camera.matrixWorld, 2);

    const w = window.innerWidth;
    const h = window.innerHeight;
    _center.y = this.centerY;

    // extent of the visible world at the halo's distance from the camera
    const viewDist = Math.max(1, camera.position.distanceTo(_center));
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * viewDist;
    const halfW = halfH * camera.aspect;

    const portrait = camera.aspect < 0.82;
    const Rx = THREE.MathUtils.clamp(halfW * 0.9, 0.3, 1.95);
    const Ry = THREE.MathUtils.clamp(halfH * (portrait ? 0.44 : 0.4), 0.24, 0.6);
    const depth = Math.min(0.6, Rx * 0.32);

    if (active) this.spin += dt * 0.17;

    for (let i = 0; i < this.activeCount; i++) {
      const s = this.slots[i];
      const a = s.angle + this.spin;
      const x = Math.cos(a) * Rx;
      const y = Math.sin(a) * Ry + Math.sin(a * 2 + i * 1.7) * 0.04;
      const z = Math.sin(a) * depth;

      _p.copy(_center)
        .addScaledVector(_right, x)
        .addScaledVector(_up, y)
        .addScaledVector(_fwd, z);

      const dist = Math.max(0.5, camera.position.distanceTo(_p));
      _p.project(camera);

      const px = (_p.x * 0.5 + 0.5) * w;
      const py = (-_p.y * 0.5 + 0.5) * h;

      const near = (z / depth + 1) * 0.5; // 0 = far side, 1 = near side
      const scale = THREE.MathUtils.clamp((viewDist / dist) * (0.82 + 0.3 * near), 0.6, 1.22);

      // fade to nothing before a word can ever be clipped by the frame edge
      const clearance = Math.min(px - s.halfW * scale, w - px - s.halfW * scale);
      const edge = THREE.MathUtils.clamp(clearance / 28, 0, 1);
      const opacity = (0.12 + 0.82 * near * near) * edge;

      s.el.style.transform =
        `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) ` +
        `scale(${scale.toFixed(3)}) translate(-50%, -50%)`;
      s.el.style.opacity = opacity.toFixed(3);

      // recycle a word with the next language while it is invisible at the back
      const back = 1 - near;
      if (back > 0.95 && !s.wasBack) {
        s.wasBack = true;
        this.assign(s);
      } else if (back < 0.6) {
        s.wasBack = false;
      }
    }
  }
}
