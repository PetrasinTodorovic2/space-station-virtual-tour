import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  60,
  window.innerWidth / window.innerHeight,
  0.1,
  2000
);
camera.position.set(18, 12, 28);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;

renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

renderer.physicallyCorrectLights = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const app = document.querySelector("#app");
if (!app) throw new Error("Nedostaje <div id='app'></div> u index.html");
app.innerHTML = "";
app.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 2, 0);

const listener = new THREE.AudioListener();
camera.add(listener);

const ambientSound = new THREE.Audio(listener);
const audioLoader = new THREE.AudioLoader();

audioLoader.load(
  "/static/space-audio.mp3",
  (buffer) => {
    ambientSound.setBuffer(buffer);
    ambientSound.setLoop(true);
    ambientSound.setVolume(0.35);
  },
  undefined,
  (err) => console.error("Audio load error:", err)
);

function startAudioOnce() {
  if (ambientSound.buffer && !ambientSound.isPlaying) {
    ambientSound.play();
  }
  window.removeEventListener("click", startAudioOnce);
  window.removeEventListener("keydown", startAudioOnce);
}
window.addEventListener("click", startAudioOnce);
window.addEventListener("keydown", startAudioOnce);

scene.add(new THREE.AmbientLight(0xffffff, 0.14));

const sunLight = new THREE.DirectionalLight(0xffffff, 1.35);
sunLight.position.set(120, 50, 140);
sunLight.castShadow = true;
scene.add(sunLight);

scene.add(new THREE.HemisphereLight(0xaecbff, 0x000010, 0.18));

const rim = new THREE.DirectionalLight(0xffffff, 0.28);
rim.position.set(-60, 10, -40);
scene.add(rim);

const fill = new THREE.DirectionalLight(0xffffff, 0.14);
fill.position.set(30, -20, 10);
scene.add(fill);

const loader = new THREE.TextureLoader();

const starsTex = loader.load("/static/zvezde.jpg");
starsTex.colorSpace = THREE.SRGBColorSpace;
scene.background = starsTex;

const solarTex = loader.load("/static/solar.jpg");
solarTex.colorSpace = THREE.SRGBColorSpace;

const earthMap = loader.load("/static/earth.jpg");
earthMap.colorSpace = THREE.SRGBColorSpace;

function makeNoiseNormalTexture(size = 256) {
  const data = new Uint8Array(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    const idx = i * 3;
    const nx = 128 + (Math.random() * 20 - 10); // ±10
    const ny = 128 + (Math.random() * 20 - 10); // ±10
    const nz = 255;
    data[idx + 0] = nx;
    data[idx + 1] = ny;
    data[idx + 2] = nz;
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
const metalMicroNormal = makeNoiseNormalTexture(256);

const earthMat = new THREE.MeshStandardMaterial({
  map: earthMap,
  metalness: 0.02,
  roughness: 0.95,
});

const earth = new THREE.Mesh(new THREE.SphereGeometry(55, 64, 64), earthMat);
earth.position.set(-120, 35, -220);
scene.add(earth);

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(56.5, 64, 64),
  new THREE.MeshBasicMaterial({
    color: 0x5aa9ff,
    transparent: true,
    opacity: 0.1,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
  })
);
atmosphere.position.copy(earth.position);
scene.add(atmosphere);

const terminator = new THREE.Mesh(
  new THREE.SphereGeometry(55.15, 64, 64),
  new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.1,
    side: THREE.FrontSide,
    depthWrite: false,
  })
);
terminator.position.copy(earth.position);
scene.add(terminator);

const metalMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(0x626a74),
  metalness: 1.0,
  roughness: 0.46,
  envMapIntensity: 1.0,
  normalMap: metalMicroNormal,
  normalScale: new THREE.Vector2(0.18, 0.18),
  clearcoat: 0.14,
  clearcoatRoughness: 0.6,
});

const metalBackMat = new THREE.MeshPhysicalMaterial({
  color: new THREE.Color(0x515965),
  metalness: 1.0,
  roughness: 0.6,
  envMapIntensity: 0.9,
  normalMap: metalMicroNormal,
  normalScale: new THREE.Vector2(0.14, 0.14),
  clearcoat: 0.1,
  clearcoatRoughness: 0.72,
});

const solarMat = new THREE.MeshStandardMaterial({
  map: solarTex,
  metalness: 0.08,
  roughness: 0.28,
  emissive: new THREE.Color(0x061a3b),
  emissiveIntensity: 0.26,
  envMapIntensity: 0.35,
});

const station = new THREE.Group();
scene.add(station);

const clickable = [];
function tag(mesh, name, desc) {
  mesh.userData = { name, desc };
  clickable.push(mesh);
  return mesh;
}

const coreGroup = new THREE.Group();
station.add(coreGroup);

const CORE_RADIUS = 3.75;
const CORE_HEIGHT = 6.6;

const coreDrum = tag(
  new THREE.Mesh(
    new THREE.CylinderGeometry(CORE_RADIUS, CORE_RADIUS, CORE_HEIGHT, 56),
    metalMat
  ),
  "Centralni modul",
  "Jezgro stanice: energija, komunikacija i stabilizacija."
);
coreDrum.castShadow = true;
coreGroup.add(coreDrum);

const coreTopY = CORE_HEIGHT / 2;
const coreBotY = -CORE_HEIGHT / 2;

const TOP_RING_H = 0.35;
const topRing = new THREE.Mesh(
  new THREE.CylinderGeometry(CORE_RADIUS + 0.15, CORE_RADIUS + 0.15, TOP_RING_H, 52),
  metalMat
);
topRing.position.y = coreTopY + TOP_RING_H / 2 - 0.04; // overlap
topRing.castShadow = true;
coreGroup.add(topRing);

const AV_H = 0.55;
const avionics = new THREE.Mesh(
  new THREE.CylinderGeometry(CORE_RADIUS - 0.45, CORE_RADIUS - 0.25, AV_H, 52),
  metalBackMat
);
avionics.position.y = coreTopY - 0.95;
avionics.castShadow = true;
coreGroup.add(avionics);

const SKIRT_H = 1.25;
const skirt = new THREE.Mesh(
  new THREE.CylinderGeometry(CORE_RADIUS - 0.55, CORE_RADIUS + 0.05, SKIRT_H, 44),
  metalBackMat
);
skirt.position.y = coreBotY - SKIRT_H / 2 + 0.08; // overlap
skirt.castShadow = true;
coreGroup.add(skirt);

const bottomRing = new THREE.Mesh(
  new THREE.TorusGeometry(CORE_RADIUS - 0.05, 0.14, 18, 120),
  metalMat
);
bottomRing.rotation.x = Math.PI / 2;
bottomRing.position.y = coreBotY + 0.55;
bottomRing.castShadow = true;
coreGroup.add(bottomRing);

const bay = new THREE.Mesh(new RoundedBoxGeometry(3.4, 2.0, 2.2, 10, 0.35), metalMat);
bay.position.set(4.6, 0.55, 0.35);
bay.rotation.y = 0.2;
bay.castShadow = true;
coreGroup.add(bay);

const sensorArm = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.6, 22), metalBackMat);
sensorArm.position.set(6.1, 0.55, 0.35);
sensorArm.rotation.z = Math.PI / 2;
sensorArm.castShadow = true;
coreGroup.add(sensorArm);

const sensorHead = new THREE.Mesh(new THREE.SphereGeometry(0.62, 26, 18), metalMat);
sensorHead.position.set(6.95, 0.55, 0.35);
sensorHead.castShadow = true;
coreGroup.add(sensorHead);

const ring = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.18, 16, 64), metalBackMat);
ring.rotation.x = Math.PI / 2;
ring.position.y = 0.3;
ring.castShadow = true;
station.add(ring);

const docking = tag(
  new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 4.2, 28), metalMat),
  "Docking modul",
  "Priključivanje letelica i teretnih kapsula."
);
docking.rotation.z = Math.PI / 2;
docking.position.set(6.5, 1.0, -2.5);
docking.castShadow = true;
station.add(docking);

const lab = tag(
  new THREE.Mesh(new RoundedBoxGeometry(6.5, 4.2, 4.2, 8, 0.55), metalMat),
  "Laboratorijski modul",
  "Eksperimenti i analiza uzoraka u mikrogravitaciji."
);
lab.position.set(8, 2.5, 4);
lab.castShadow = true;
station.add(lab);

const living = tag(
  new THREE.Mesh(new RoundedBoxGeometry(5.5, 5.5, 5.5, 8, 0.65), metalMat),
  "Stambeni modul",
  "Kabine posade + sistemi za održavanje života."
);
living.position.set(-7.5, -1.5, -4.5);
living.castShadow = true;
station.add(living);

function createSolarWing(z, name) {
  const hinge = new THREE.Group();
  hinge.position.set(0, 4.8, z);
  station.add(hinge);

  const frameThickness = 0.28;
  const frameHalf = frameThickness / 2;

  const frame = tag(
    new THREE.Mesh(
      new THREE.BoxGeometry(11, frameThickness, 4.8),
      [metalMat, metalMat, metalMat, metalBackMat, metalMat, metalMat]
    ),
    name,
    "Solarni panel: konverzija sunčeve energije u električnu."
  );
  frame.castShadow = true;
  frame.rotation.z = Math.PI * 0.03;
  hinge.add(frame);

  const plateThickness = 0.1;
  const plateHalf = plateThickness / 2;

  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(10.75, plateThickness, 4.55),
    [metalMat, metalMat, solarMat, metalBackMat, metalMat, metalMat]
  );
  plate.castShadow = true;
  frame.add(plate);

  const spacerPositions = [
    [-5.0, -2.0],
    [5.0, -2.0],
    [-5.0, 2.0],
    [5.0, 2.0],
  ];

  const spacerGeom = new THREE.CylinderGeometry(0.07, 0.07, 1, 12);
  const spacers = spacerPositions.map(([x, zPos]) => {
    const s = new THREE.Mesh(spacerGeom, metalBackMat);
    s.castShadow = true;
    s.position.set(x, frameHalf, zPos);
    frame.add(s);
    return s;
  });

  const antennaAdapter = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.26, 14), metalMat);
  antennaAdapter.position.set(4.9, plateHalf + 0.13, 0);
  plate.add(antennaAdapter);

  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 12), metalMat);
  antenna.position.set(0, 1.2, 0);
  antenna.rotation.z = Math.PI / 4;
  antennaAdapter.add(antenna);

  plate.userData.baseGap = 0.12;
  plate.userData.frameHalf = frameHalf;
  plate.userData.plateHalf = plateHalf;
  plate.userData.spacers = spacers;

  return { hinge, antenna, plate };
}

const wingFront = createSolarWing(12, "Solarni panel A");
const wingBack = createSolarWing(-12, "Solarni panel B");
wingBack.hinge.rotation.y = Math.PI;

const armBase = new THREE.Group();
armBase.position.set(6.5, -2.8, 1.5);
station.add(armBase);

const armSeg1 = tag(
  new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.45, 0.45), metalMat),
  "Robot-ruka",
  "Servisni manipulator za održavanje i popravke."
);
armSeg1.castShadow = true;
armBase.add(armSeg1);

const armJoint = new THREE.Group();
armJoint.position.set(1.2, 0, 0);
armSeg1.add(armJoint);

const armSeg2 = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.38, 0.38), metalMat);
armSeg2.position.set(1.0, 0, 0);
armSeg2.castShadow = true;
armJoint.add(armSeg2);

const marker = new THREE.PointLight(0xffcc88, 1.15, 20);
marker.position.set(0, -5.2, 0);
station.add(marker);

const navHolder = new THREE.Group();

navHolder.position.set(0, 3.5, 0); 
living.add(navHolder);

const navLight = new THREE.PointLight(0xff3355, 8.0, 140);
navLight.decay = 1.2;
navHolder.add(navLight);

const navBulb = new THREE.Mesh(
  new THREE.SphereGeometry(0.22, 16, 12),
  new THREE.MeshStandardMaterial({
    color: 0x220008,
    emissive: new THREE.Color(0xff3355),
    emissiveIntensity: 10.0,
    metalness: 0.0,
    roughness: 0.25,
  })
);
navHolder.add(navBulb);


function addLed(x, y, z, color = 0x6ad3ff) {
  const led = new THREE.PointLight(color, 0.35, 6);
  led.position.set(x, y, z);
  station.add(led);
}
addLed(2, 5, 0);
addLed(-2, -4, 1);
addLed(6, 1, -3);

const infoBox = document.createElement("div");
infoBox.style.cssText = `
  position: fixed;
  left: 16px;
  bottom: 16px;
  max-width: 360px;
  padding: 12px 14px;
  background: rgba(0,0,0,0.55);
  color: white;
  font-family: system-ui, Arial;
  border-radius: 12px;
  backdrop-filter: blur(8px);
  display: none;
  line-height: 1.35;
`;
document.body.appendChild(infoBox);

const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

function onClick(e) {
  const rect = renderer.domElement.getBoundingClientRect();
  mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObjects(clickable, true);

  if (hits.length) {
    const data = hits[0].object.userData;
    if (data?.name) {
      infoBox.innerHTML = `<b>${data.name}</b><br/><span style="opacity:.9">${data.desc}</span>`;
      infoBox.style.display = "block";
      return;
    }
  }
  infoBox.style.display = "none";
}
window.addEventListener("click", onClick);

let t = 0;

function animate() {
  requestAnimationFrame(animate);
  t += 0.016;

  station.rotation.y += 0.0005;
  station.position.x = Math.sin(t * 0.15) * 0.5;
  station.position.z = Math.cos(t * 0.15) * 0.5;

  const open = 0.35 + Math.sin(t * 0.8) * 0.18;
  wingFront.hinge.rotation.x = open;
  wingBack.hinge.rotation.x = open;

  wingFront.antenna.rotation.y += 0.01;
  wingBack.antenna.rotation.y -= 0.01;

  function updateWingGap(wing) {
    const baseGap = wing.plate.userData.baseGap;
    const vib = Math.sin(t * 10.0) * 0.01 + Math.sin(t * 3.2) * 0.006;
    const gapNow = baseGap + vib;

    const frameHalf = wing.plate.userData.frameHalf;
    const plateHalf = wing.plate.userData.plateHalf;
    const spacers = wing.plate.userData.spacers;

    wing.plate.position.y = frameHalf + gapNow + plateHalf;

    for (const s of spacers) {
      s.scale.y = gapNow;
      s.position.y = frameHalf + gapNow / 2;
    }
  }
  updateWingGap(wingFront);
  updateWingGap(wingBack);

  armBase.rotation.z = Math.sin(t * 1.2) * 0.25;
  armJoint.rotation.y = Math.sin(t * 1.8) * 0.55;

  earth.rotation.y += 0.00025;
  atmosphere.rotation.y += 0.00025;
  terminator.lookAt(sunLight.position);

  const blink = 0.25 + Math.abs(Math.sin(t * 2.8)) * 1.0;
  navLight.intensity = 10.0 * blink;
  navBulb.material.emissiveIntensity = 14.0 * blink;


  solarMat.emissiveIntensity = 0.22 + Math.abs(Math.sin(t * 1.4)) * 0.18;

  controls.update();
  renderer.render(scene, camera);
}
animate();

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});
