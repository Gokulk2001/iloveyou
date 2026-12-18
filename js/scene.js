import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const TARGET = new THREE.Vector3(0, -0.2, 0);
export const HOME = new THREE.Vector3(0.22, 0.4, 4.1);

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b0508');
  scene.fog = new THREE.FogExp2('#0b0508', 0.028);

  const camera = new THREE.PerspectiveCamera(
    34,
    window.innerWidth / window.innerHeight,
    0.1,
    60
  );
  camera.position.copy(HOME);

  // ---------------------------------------------------------------- lights
  const hemi = new THREE.HemisphereLight('#ffc7cf', '#160309', 0.2);
  scene.add(hemi);

  const key = new THREE.DirectionalLight('#ffe0cc', 1.8);
  key.position.set(3.4, 4.6, 3.2);
  scene.add(key);

  const rim = new THREE.DirectionalLight('#ff2f5e', 1.8);
  rim.position.set(-3.8, 1.4, -3.4);
  scene.add(rim);

  const fill = new THREE.DirectionalLight('#7f8cff', 0.35);
  fill.position.set(0.5, -2.2, 3.4);
  scene.add(fill);

  const kiss = new THREE.PointLight('#ffb0a0', 0.6, 6, 2);
  kiss.position.set(0.7, 0.9, 1.5);
  scene.add(kiss);

  // soft studio environment for believable petal sheen
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.035);
  scene.environment = envRT.texture;
  pmrem.dispose();

  // ---------------------------------------------------------------- controls
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.7;
  controls.minDistance = 2.9;
  controls.maxDistance = 7.4;
  controls.minPolarAngle = 0.62;
  controls.maxPolarAngle = 1.94;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.7;
  controls.update();

  // ---------------------------------------------------------------- post
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.38, // strength
    0.62, // radius
    1.05  // threshold
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let quality = 'high';
  let composerEnabled = true;

  function setQuality(next) {
    if (next === quality) return;
    quality = next;
    if (next === 'high') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      composerEnabled = true;
    } else if (next === 'medium') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      composerEnabled = false;
    } else {
      renderer.setPixelRatio(1);
      composerEnabled = false;
    }
    resize();
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloom.setSize(w, h);
  }

  function render() {
    if (composerEnabled) composer.render();
    else renderer.render(scene, camera);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 120));

  return {
    renderer,
    scene,
    camera,
    controls,
    bloom,
    render,
    resize,
    setQuality,
    get quality() { return quality; },
  };
}
