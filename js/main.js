import * as THREE from 'three';
import { createStage, HOME, TARGET } from './scene.js';
import { createRose } from './rose.js';
import { createFallingPetals, createDust } from './petals.js';
import { TextOrbit } from './textOrbit.js';
import { LANGUAGES } from './languages.js';

const CYCLE = 3.4; // seconds each language is held in the centre

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

const app = document.getElementById('app');
const canvas = document.getElementById('stage');
const phraseEl = document.getElementById('phrase');
const langEl = document.getElementById('langline');
const barEl = document.getElementById('progress-bar');
const listEl = document.getElementById('list');
const gridEl = document.getElementById('list-grid');
const btnPause = document.getElementById('btn-pause');
const btnNext = document.getElementById('btn-next');
const btnList = document.getElementById('btn-list');
const btnFull = document.getElementById('btn-full');
const btnClose = document.getElementById('btn-close');

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const state = { paused: false };
let index = 0;
let elapsed = 0;
let simTime = 0;
let listOpen = false;

/* ------------------------------------------------------------------ *
 *  Graceful fallback
 * ------------------------------------------------------------------ */
function showFallback(err) {
  if (err) console.warn('3D view unavailable — showing the plain list.', err);
  canvas.style.display = 'none';
  document.getElementById('glow').style.display = 'none';
  document.getElementById('orbit').style.display = 'none';
  document.getElementById('caption').style.display = 'none';
  document.getElementById('controls').style.display = 'none';
  document.getElementById('top').style.display = 'none';

  const fb = document.getElementById('fallback');
  const ul = document.getElementById('fallback-list');
  ul.innerHTML = '';
  for (const lang of LANGUAGES) {
    const li = document.createElement('li');
    li.textContent = lang.phrase;
    li.dir = lang.rtl ? 'rtl' : 'ltr';
    const span = document.createElement('span');
    span.textContent = lang.name;
    li.appendChild(span);
    ul.appendChild(li);
  }
  fb.hidden = false;
}

/* ------------------------------------------------------------------ *
 *  Stage
 * ------------------------------------------------------------------ */
let stage;
try {
  stage = createStage(canvas);
} catch (err) {
  showFallback(err);
}

if (stage) boot(stage);

function boot(stage) {
  const { scene, camera, controls, renderer } = stage;

  const rose = createRose({ instant: reduced });
  scene.add(rose.group);

  const petals = createFallingPetals({ count: window.innerWidth < 700 ? 14 : 22 });
  scene.add(petals.mesh);

  const dust = createDust({ count: window.innerWidth < 700 ? 160 : 300 });
  scene.add(dust.points);

  const orbit = new TextOrbit(document.getElementById('orbit'), LANGUAGES, { maxSlots: 14 });

  if (reduced) controls.autoRotate = false;

  /* ---------------------------------------------------------------- caption */
  let captionToken = 0;

  function fitPhrase() {
    phraseEl.style.fontSize = '';
    const max = Math.max(120, phraseEl.parentElement.clientWidth * 0.97);
    let size = parseFloat(getComputedStyle(phraseEl).fontSize) || 32;
    let guard = 0;
    while (phraseEl.scrollWidth > max && size > 15 && guard++ < 60) {
      size *= 0.93;
      phraseEl.style.fontSize = size.toFixed(1) + 'px';
    }
  }

  function showCaption(i, immediate = false) {
    const lang = LANGUAGES[i];
    const token = ++captionToken;

    const apply = () => {
      if (token !== captionToken) return;
      phraseEl.textContent = lang.phrase;
      phraseEl.dir = lang.rtl ? 'rtl' : 'ltr';
      langEl.textContent = `${lang.name.toUpperCase()} · ${String(i + 1).padStart(2, '0')} / ${LANGUAGES.length}`;
      fitPhrase();
      requestAnimationFrame(() => {
        if (token !== captionToken) return;
        phraseEl.classList.remove('out');
        langEl.classList.remove('out');
      });
      markActive();
    };

    if (immediate) {
      apply();
      return;
    }

    phraseEl.classList.add('out');
    langEl.classList.add('out');
    window.setTimeout(apply, 380);
  }

  function advance(dir = 1) {
    index = (index + dir + LANGUAGES.length) % LANGUAGES.length;
    elapsed = 0;
    showCaption(index);
  }

  function jump(i) {
    index = ((i % LANGUAGES.length) + LANGUAGES.length) % LANGUAGES.length;
    elapsed = 0;
    showCaption(index);
  }

  /* ---------------------------------------------------------------- list */
  const listButtons = [];

  LANGUAGES.forEach((lang, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'list-item';

    const ph = document.createElement('span');
    ph.className = 'it-phrase';
    ph.textContent = lang.phrase;
    ph.dir = lang.rtl ? 'rtl' : 'ltr';

    const nm = document.createElement('span');
    nm.className = 'it-name';
    nm.textContent = lang.name;

    b.append(ph, nm);
    b.addEventListener('click', () => {
      jump(i);
      closeList();
    });

    gridEl.appendChild(b);
    listButtons.push(b);
  });

  function markActive() {
    listButtons.forEach((b, i) => b.classList.toggle('active', i === index));
  }

  function openList() {
    listOpen = true;
    listEl.classList.add('open');
    listEl.setAttribute('aria-hidden', 'false');
    app.classList.remove('idle');
    clearTimeout(idleTimer);
    const active = listButtons[index];
    if (active) active.scrollIntoView({ block: 'center' });
    btnClose.focus({ preventScroll: true });
  }

  function closeList() {
    listOpen = false;
    listEl.classList.remove('open');
    listEl.setAttribute('aria-hidden', 'true');
    btnList.focus({ preventScroll: true });
    wake();
  }

  /* ---------------------------------------------------------------- controls */
  function setPaused(p) {
    state.paused = p;
    app.classList.toggle('paused', p);
    controls.autoRotate = !p && !reduced;
    btnPause.classList.toggle('on', p);
    btnPause.setAttribute('aria-label', p ? 'Resume motion' : 'Pause motion');
    btnPause.title = p ? 'Resume (Space)' : 'Pause (Space)';
  }

  function pulseRose() {
    if (!rose.isBloomed) return; // let the bud finish opening first
    rose.triggerPulse();
    petals.burst?.(8);
  }

  btnPause.addEventListener('click', () => {
    setPaused(!state.paused);
    wake();
  });

  btnNext.addEventListener('click', () => {
    advance(1);
    wake();
  });

  btnList.addEventListener('click', () => {
    if (listOpen) closeList();
    else openList();
  });

  btnClose.addEventListener('click', closeList);

  btnFull.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.();
    }
    wake();
  });

  /* ---------------------------------------------------------------- pointer */
  let down = null;

  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    app.classList.add('dragging');
    wake();
  });

  window.addEventListener('pointerup', (e) => {
    app.classList.remove('dragging');
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 500;
    const onCanvas = e.target === canvas;
    down = null;
    if (onCanvas && moved < 8 && quick) pulseRose();
  });

  canvas.addEventListener('pointercancel', () => {
    down = null;
    app.classList.remove('dragging');
  });

  canvas.addEventListener('dblclick', () => startReset());

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = e.target && e.target.tagName;
    const typing = tag === 'INPUT' || tag === 'TEXTAREA';

    if (e.key === 'Escape') {
      if (listOpen) closeList();
      return;
    }
    if (typing) return;

    switch (e.key) {
      case 'ArrowRight':
        e.preventDefault();
        advance(1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        advance(-1);
        break;
      case ' ':
      case 'Spacebar':
        if (tag === 'BUTTON') return; // let the button handle its own space
        e.preventDefault();
        setPaused(!state.paused);
        break;
      case 'l':
      case 'L':
        if (listOpen) closeList();
        else openList();
        break;
      case 'f':
      case 'F':
        btnFull.click();
        break;
      case 'r':
      case 'R':
        startReset();
        break;
      default:
        break;
    }
  });

  document.addEventListener('fullscreenchange', () => {
    btnFull.classList.toggle('on', !!document.fullscreenElement);
    btnFull.setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen');
  });

  /* ---------------------------------------------------------------- idle UI */
  let idleTimer = 0;

  function wake() {
    app.classList.remove('idle');
    clearTimeout(idleTimer);
    if (!listOpen) {
      idleTimer = window.setTimeout(() => app.classList.add('idle'), 5200);
    }
  }

  window.addEventListener('pointermove', wake, { passive: true });
  window.addEventListener('pointerdown', wake, { passive: true });
  window.addEventListener('keydown', wake);

  /* ---------------------------------------------------------------- camera reset */
  const reset = { active: false, t: 0, fromPos: new THREE.Vector3(), fromTarget: new THREE.Vector3() };

  function startReset() {
    reset.active = true;
    reset.t = 0;
    reset.fromPos.copy(camera.position);
    reset.fromTarget.copy(controls.target);
    controls.enabled = false;
  }

  /* ---------------------------------------------------------------- layout */
  function responsive() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    const portrait = aspect < 0.82;
    orbit.setCount(portrait ? 8 : w < 1100 ? 11 : 14);

    // keep the flower comfortably inside narrow / short screens
    const scale = portrait
      ? THREE.MathUtils.clamp(aspect / 0.82, 0.56, 0.8)
      : h < 600
        ? 0.78
        : 1;
    rose.group.scale.setScalar(scale);
    rose.group.position.y = 0.02 + (1 - scale) * 0.42;
    orbit.centerY = 0.06 + (1 - scale) * 0.36;

    fitPhrase();
  }

  window.addEventListener('resize', responsive);
  window.addEventListener('orientationchange', () => setTimeout(responsive, 150));

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      orbit.remeasure();
      fitPhrase();
    });
  }

  /* ---------------------------------------------------------------- start */
  showCaption(0, true);
  responsive();
  wake();

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      canvas.classList.add('ready');
      rose.start(); // growth begins as the canvas fades in
    });
  });

  /* ---------------------------------------------------------------- loop */
  let last = performance.now();
  let qualityStage = 0;
  let fpsFrames = 0;
  let fpsTime = 0;
  let lastReveal = -1;

  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;

    if (!state.paused) {
      elapsed += dt;
      if (!reduced) simTime += dt;

      rose.update(dt, simTime); // drives the grow-in (stem -> bud -> bloom), then breath + pulse
      // petals and dust only appear as the bloom starts to open
      const reveal = reduced ? 1 : smooth(0, 1, (rose.age - 3.3) / 1.9);
      if (reveal !== lastReveal) {
        petals.setFade(reveal);
        dust.setFade(reveal);
        lastReveal = reveal;
      }
      if (reveal > 0) {
        petals.update(dt, simTime, !reduced);
        dust.update(dt, simTime, !reduced);
      }

      if (elapsed >= CYCLE) {
        elapsed -= CYCLE;
        advance(1);
      }
    }

    if (reset.active) {
      reset.t += dt / 0.9;
      const k = Math.min(1, reset.t);
      const e = 1 - Math.pow(1 - k, 3);
      camera.position.lerpVectors(reset.fromPos, HOME, e);
      controls.target.lerpVectors(reset.fromTarget, TARGET, e);
      camera.lookAt(controls.target);
      if (k >= 1) {
        reset.active = false;
        controls.enabled = true;
      }
    } else {
      controls.update(dt);
    }

    orbit.update(camera, simTime, dt, { active: !state.paused && !reduced });

    barEl.style.transform = `scaleX(${Math.min(1, elapsed / CYCLE).toFixed(4)})`;

    stage.render();

    // gentle, one-way quality fallback if the device is struggling
    if (qualityStage < 2 && simTime > 2.5) {
      fpsFrames++;
      fpsTime += dt;
      if (fpsTime >= 2.5) {
        const fps = fpsFrames / fpsTime;
        fpsFrames = 0;
        fpsTime = 0;
        if (fps < 42) {
          qualityStage++;
          stage.setQuality(qualityStage === 1 ? 'medium' : 'low');
        } else {
          qualityStage = 2; // fast enough — stop checking
        }
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
