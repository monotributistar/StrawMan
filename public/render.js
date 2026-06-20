/**
 * StrawMan Render Engine — Browser-side
 * Three.js scene + VRM avatar + animation loop
 */

import * as THREE from "three";
import { VRMLoaderPlugin, VRMUtils, VRMHumanBoneName } from "/node_modules/@pixiv/three-vrm/lib/three-vrm.module.js";

// ── State ──────────────────────────────────────────────
let scene, camera, renderer, clock;
let currentVrm = null;
let personaConfig = null;
let hasVrm = false;

// ── DOM Elements ───────────────────────────────────────
const canvas = document.getElementById("three-canvas");
const loadingEl = document.getElementById("loading");
const introTitle = document.getElementById("intro-title");
const lowerThird = document.getElementById("lower-third");
const lowerName = lowerThird.querySelector(".name");
const lowerRole = lowerThird.querySelector(".role");

// ── URL Params ─────────────────────────────────────────
const params = new URLSearchParams(window.location.search);
const personaId = params.get("persona") || "abogado";
const audioPath = params.get("audio");
const duration = parseFloat(params.get("duration") || "10");

// ── Init ───────────────────────────────────────────────
async function init() {
  loadingEl.textContent = "🎭 Cargando persona...";
  
  // Fetch persona config
  const resp = await fetch(`/api/persona/${personaId}`);
  if (!resp.ok) {
    loadingEl.textContent = `❌ Persona "${personaId}" no encontrada`;
    throw new Error(`Persona not found: ${personaId}`);
  }
  personaConfig = await resp.json();
  
  // Setup Three.js
  setupScene();
  setupLighting();
  
  // Try to load VRM, fall back to placeholder
  await loadAvatar();
  
  // Apply overlays
  applyOverlays();
  
  // Start animation loop
  clock = new THREE.Clock();
  animate();
  
  // Signal ready
  loadingEl.classList.add("hidden");
  window.__RENDER_READY__ = true;
  console.log("__READY__");
}

function setupScene() {
  // Renderer
  renderer = new THREE.WebGLRenderer({ 
    canvas, 
    antialias: true, 
    preserveDrawingBuffer: true,
    alpha: false 
  });
  renderer.setSize(1920, 1080);
  renderer.setPixelRatio(1);  // Fixed for frame capture consistency
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  
  // Scene with persona background
  scene = new THREE.Scene();
  const bgColor = personaConfig?.palette?.background || "#2c2c3a";
  scene.background = new THREE.Color(bgColor);
  
  // Camera
  camera = new THREE.PerspectiveCamera(35, 1920 / 1080, 0.1, 20);
  camera.position.set(0, 1.55, 2.8);
  camera.lookAt(0, 1.2, 0);
}

function setupLighting() {
  // Ambient
  const ambient = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambient);
  
  // Key light (front-right)
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(1, 2, 3);
  scene.add(key);
  
  // Fill light (front-left)
  const fill = new THREE.DirectionalLight(0xffffff, 1.0);
  fill.position.set(-1, 1.5, 2);
  scene.add(fill);
  
  // Rim light (back)
  const rim = new THREE.DirectionalLight(0xffffff, 0.8);
  rim.position.set(0, 2, -1);
  scene.add(rim);
  
  // Ground plane (subtle shadow catch)
  const groundGeo = new THREE.PlaneGeometry(10, 10);
  const groundMat = new THREE.MeshStandardMaterial({ 
    color: 0x333333, 
    roughness: 0.9,
    transparent: true,
    opacity: 0.3
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.5;
  scene.add(ground);
}

async function loadAvatar() {
  loadingEl.textContent = "🎭 Cargando modelo 3D...";
  
  try {
    const vrmPath = personaConfig?.vrm || "assets/models/strawman-base.vrm";
    
    // Check if VRM file exists
    const checkResp = await fetch(vrmPath, { method: "HEAD" });
    if (!checkResp.ok) {
      throw new Error(`VRM not found at ${vrmPath} (${checkResp.status})`);
    }
    
    // Load VRM
    const loader = new THREE.GLTFLoader();
    loader.register((parser) => new VRMLoaderPlugin(parser));
    
    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        vrmPath,
        (gltf) => resolve(gltf),
        (progress) => {
          const pct = Math.round((progress.loaded / progress.total) * 100);
          loadingEl.textContent = `🎭 Cargando modelo... ${pct}%`;
        },
        (err) => reject(err)
      );
    });
    
    currentVrm = gltf.userData.vrm;
    if (!currentVrm) {
      throw new Error("VRM data not found in loaded model");
    }
    
    // Setup VRM
    VRMUtils.rotateVRM0(currentVrm);
    scene.add(currentVrm.scene);
    
    // Apply texture if specified
    applyTexture();
    
    hasVrm = true;
    loadingEl.textContent = "✅ Modelo VRM cargado";
    console.log("VRM loaded successfully");
    
  } catch (err) {
    console.warn("VRM load failed, using placeholder:", err.message);
    loadingEl.textContent = "⚠️ Usando placeholder (VRM no encontrado)";
    loadPlaceholder();
  }
}

function applyTexture() {
  if (!currentVrm || !personaConfig?.texture) return;
  
  const texturePath = personaConfig.texture;
  const textureLoader = new THREE.TextureLoader();
  
  textureLoader.load(texturePath, (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    
    currentVrm.scene.traverse((child) => {
      if (child.isMesh && child.material) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of materials) {
          if (mat.map) {
            mat.map = texture;
            mat.needsUpdate = true;
          }
        }
      }
    });
    
    console.log("Texture applied:", texturePath);
  }, undefined, () => {
    console.warn("Texture not found:", texturePath);
  });
}

function loadPlaceholder() {
  // Simple placeholder figure (capsule body + sphere head)
  const group = new THREE.Group();
  
  // Body
  const bodyGeo = new THREE.CapsuleGeometry(0.2, 0.8, 4, 8);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.5 });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 1.0;
  group.add(body);
  
  // Head
  const headGeo = new THREE.SphereGeometry(0.2, 16, 16);
  const headMat = new THREE.MeshStandardMaterial({ color: 0xffddaa, roughness: 0.5 });
  const head = new THREE.Mesh(headGeo, headMat);
  head.position.y = 1.65;
  group.add(head);
  
  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.04, 8, 8);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.07, 1.68, -0.16);
  group.add(leftEye);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.07, 1.68, -0.16);
  group.add(rightEye);
  
  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.06, 0.5, 4, 8);
  const leftArm = new THREE.Mesh(armGeo, bodyMat);
  leftArm.position.set(-0.28, 1.25, 0);
  leftArm.rotation.z = 0.2;
  group.add(leftArm);
  const rightArm = new THREE.Mesh(armGeo, bodyMat);
  rightArm.position.set(0.28, 1.25, 0);
  rightArm.rotation.z = -0.2;
  group.add(rightArm);
  
  // Store as pseudo-VRM structure
  currentVrm = {
    scene: group,
    humanoid: null,
    expressionManager: null,
  };
  
  scene.add(group);
  hasVrm = false;
  console.log("Placeholder figure created");
}

function applyOverlays() {
  if (!personaConfig) return;
  
  const { palette, typography, overlay } = personaConfig;
  
  // Intro title
  introTitle.style.fontFamily = `"${typography.titleFont}", serif`;
  introTitle.style.fontSize = `${typography.titleSize}px`;
  introTitle.style.fontWeight = typography.titleWeight;
  introTitle.style.color = palette.primary;
  introTitle.textContent = overlay.introTitle || "";
  
  // Lower third
  lowerThird.style.fontFamily = `"${typography.bodyFont}", sans-serif`;
  lowerThird.style.fontSize = `${typography.lowerThirdSize}px`;
  lowerThird.style.color = palette.primary;
  lowerThird.style.borderLeftColor = palette.accent;
  lowerThird.style.backgroundColor = `${palette.secondary}99`;
  lowerName.textContent = overlay.lowerThirdName || personaConfig.name || "";
  lowerRole.textContent = ` | ${overlay.lowerThirdRole || personaConfig.role || ""}`;
  
  // Show intro title
  if (overlay.introTitle) {
    setTimeout(() => {
      introTitle.classList.add("visible");
      setTimeout(() => {
        introTitle.classList.remove("visible");
      }, (overlay.introDuration || 3) * 1000);
    }, 500);
  }
  
  // Show lower third
  setTimeout(() => {
    lowerThird.classList.add("visible");
  }, 800);
}

// ── Animation Loop ─────────────────────────────────────
function animate() {
  requestAnimationFrame(animate);
  
  const delta = clock.getDelta();
  const elapsed = clock.getElapsedTime();
  
  // Idle breathing (subtle)
  if (currentVrm?.scene) {
    const breath = Math.sin(elapsed * 1.5) * 0.015;
    currentVrm.scene.position.y = breath;
    
    // Subtle sway
    currentVrm.scene.rotation.y = Math.sin(elapsed * 0.7) * 0.02;
  }
  
  // Face/expression idle animation for VRM
  if (currentVrm?.expressionManager && hasVrm) {
    // Subtle blink
    const blinkCycle = Math.sin(elapsed * 3.0);
    if (blinkCycle > 0.95) {
      currentVrm.expressionManager.setValue("blink", (blinkCycle - 0.95) * 20);
    } else {
      currentVrm.expressionManager.setValue("blink", 0);
    }
  }
  
  renderer.render(scene, camera);
}

// ── Start ──────────────────────────────────────────────
init().catch((err) => {
  loadingEl.textContent = `❌ Error: ${err.message}`;
  console.error("Init error:", err);
});

// Expose for Puppeteer
window.__RENDER_READY__ = false;
