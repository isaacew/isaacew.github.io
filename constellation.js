/* Isaac Weintraub Research Archive — Multi-Theme Three.js Horizon Field & 3D Publication Constellation */

import * as THREE from "./libs/three.module.min.js";
import { ART_AMBIENT_PALETTES } from "./art-styles.js";

function webglSupported() {
  try {
    const c = document.createElement("canvas");
    const gl = window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl"));
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch (_) {
    return false;
  }
}

const REDUCED_MOTION =
  typeof window !== "undefined" &&
  window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ======================================================================
// 1. Cyber-Noir 3D High-Voltage Lightning Strikes & Plasma Conduit Field
// ======================================================================
function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function createPinpointNodeTexture() {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  const halo = ctx.createRadialGradient(64, 64, 0, 64, 64, 58);
  halo.addColorStop(0, "rgba(255, 255, 255, 0.95)");
  halo.addColorStop(0.12, "rgba(255, 255, 255, 0.45)");
  halo.addColorStop(0.38, "rgba(255, 255, 255, 0.09)");
  halo.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Minimalist architectural diamond conductor pinpoint
  ctx.save();
  ctx.translate(64, 64);
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(10, 0);
  ctx.lineTo(0, 14);
  ctx.lineTo(-10, 0);
  ctx.closePath();
  ctx.fillStyle = "#ffffff";
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(26, 0);
  ctx.moveTo(0, -26);
  ctx.lineTo(0, 26);
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createFlashGlowTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, "rgba(255, 255, 255, 1)");
  grad.addColorStop(0.12, "rgba(255, 255, 255, 0.72)");
  grad.addColorStop(0.34, "rgba(255, 255, 255, 0.22)");
  grad.addColorStop(0.68, "rgba(255, 255, 255, 0.04)");
  grad.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createShockRingTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");

  ctx.save();
  ctx.beginPath();
  ctx.arc(128, 128, 96, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.92)";
  ctx.lineWidth = 3.2;
  ctx.shadowColor = "rgba(255, 255, 255, 0.85)";
  ctx.shadowBlur = 12;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(128, 128, 72, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 1.6;
  ctx.shadowBlur = 6;
  ctx.stroke();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

const BOLT_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BOLT_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uCoreColor;
  uniform float uOpacity;
  uniform float uReveal;
  uniform float uTipFade;
  uniform float uTime;
  uniform float uSeed;
  uniform float uSharpness;
  varying vec2 vUv;

  void main() {
    // High-speed progressive leader propagation along the plasma channel (0 -> 1.18)
    float edge0 = max(0.0, uReveal - 0.14);
    float edge1 = uReveal + 0.001;
    float revealMask = 1.0 - smoothstep(edge0, edge1, vUv.x);
    if (revealMask < 0.003) discard;

    // Taper secondary fork tips cleanly while keeping main strike rooted on impact
    float tipMask = 1.0 - smoothstep(0.80, 1.0, vUv.x) * uTipFade;

    float across = abs(vUv.y - 0.5) * 2.0;
    float core = exp(-across * across * (30.0 * uSharpness));
    float sheath = exp(-across * across * (7.5 * uSharpness)) * 0.56;
    float halo = exp(-across * across * (2.1 * uSharpness)) * 0.22;

    // Live electrical crackle along the ionized channel
    float crackle = 0.84 + 0.16 * sin(vUv.x * 48.0 - uTime * 44.0 + uSeed);

    // Hot ionizing leader head flash while streaking toward target
    float headDist = abs(vUv.x - uReveal);
    float headBoost = (uReveal < 1.02) ? exp(-headDist * headDist * 220.0) * 0.65 : 0.0;

    float intensity = (core + sheath + halo + headBoost * (core + sheath)) * revealMask * tipMask * crackle;
    float coreMix = clamp(core * 1.15 + headBoost * 0.55, 0.0, 1.0);
    vec3 col = mix(uColor, uCoreColor, coreMix);
    float alpha = clamp(intensity * uOpacity, 0.0, 1.0);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const STRIKE_POOL_SIZE = 4;
const STRIKE_MAIN_SEGS = 24;
const STRIKE_BRANCH_COUNT = 3;
const STRIKE_BRANCH_SEGS = 10;

const ARC_POOL_SIZE = 7;
const ARC_SEGS = 14;
const NODE_RING_POOL_SIZE = 8;
const STREAK_COUNT = 26;

function createRibbonGeometry(segments) {
  const verts = (segments + 1) * 2;
  const positions = new Float32Array(verts * 3);
  const uvs = new Float32Array(verts * 2);
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    uvs[i * 4] = u;
    uvs[i * 4 + 1] = 0;
    uvs[i * 4 + 2] = u;
    uvs[i * 4 + 3] = 1;

    if (i < segments) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return { geo, positions };
}

function createBoltShaderMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: BOLT_VERTEX_SHADER,
    fragmentShader: BOLT_FRAGMENT_SHADER,
    uniforms: {
      uColor: { value: new THREE.Color(0xd4ff2b) },
      uCoreColor: { value: new THREE.Color(0xfcfff0) },
      uOpacity: { value: 0 },
      uReveal: { value: 0 },
      uTipFade: { value: 0 },
      uTime: { value: 0 },
      uSeed: { value: 0 },
      uSharpness: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

function fillLightningPath(outPts, start, end, segs, roughness, axisA, axisB) {
  outPts[0].copy(start);
  outPts[segs].copy(end);

  const phaseA1 = Math.random() * Math.PI * 2;
  const phaseB1 = Math.random() * Math.PI * 2;
  const phaseA2 = Math.random() * Math.PI * 2;
  const phaseB2 = Math.random() * Math.PI * 2;

  let walkA = 0;
  let walkB = 0;
  const offsetsA = new Float32Array(segs + 1);
  const offsetsB = new Float32Array(segs + 1);

  for (let k = 1; k < segs; k++) {
    const u = k / segs;
    const env = Math.sin(u * Math.PI);
    const kinkA =
      Math.sin(u * Math.PI * 3.0 + phaseA1) * 0.42 +
      Math.sin(u * Math.PI * 7.0 + phaseA2) * 0.24;
    const kinkB =
      Math.sin(u * Math.PI * 3.0 + phaseB1) * 0.42 +
      Math.sin(u * Math.PI * 7.0 + phaseB2) * 0.24;

    walkA = walkA * 0.45 + (Math.random() - 0.5) * 1.45;
    walkB = walkB * 0.45 + (Math.random() - 0.5) * 1.45;

    offsetsA[k] = (kinkA + walkA * 0.72) * roughness * env;
    offsetsB[k] = (kinkB + walkB * 0.72) * roughness * env * 0.65;
  }

  for (let k = 1; k < segs; k++) {
    const u = k / segs;
    outPts[k].lerpVectors(start, end, u);
    outPts[k].addScaledVector(axisA, offsetsA[k]);
    outPts[k].addScaledVector(axisB, offsetsB[k]);
  }
}

function buildOrthogonalGrid(width, depth, segX, segZ) {
  const numVerts = (segX + 1) * segZ * 2 + (segZ + 1) * segX * 2;
  const positions = new Float32Array(numVerts * 3);
  const colors = new Float32Array(numVerts * 4);
  const alphas = new Float32Array(numVerts);

  const halfW = width * 0.5;
  const halfD = depth * 0.5;
  let vIdx = 0;

  const pushVertex = (x, z) => {
    const pOff = vIdx * 3;
    positions[pOff] = x;
    positions[pOff + 1] = 0;
    positions[pOff + 2] = z;

    const nx = x / halfW;
    const nz = z / halfD;
    const radial = Math.sqrt(nx * nx + nz * nz);
    const edgeFade = 1.0 - smoothstep(0.3, 1.02, radial);
    const horizonFade = smoothstep(-1.05, 0.35, nz);
    const a = edgeFade * (0.42 + 0.58 * horizonFade);

    alphas[vIdx] = a;
    const cOff = vIdx * 4;
    colors[cOff] = 1;
    colors[cOff + 1] = 1;
    colors[cOff + 2] = 1;
    colors[cOff + 3] = a;
    vIdx += 1;
  };

  for (let ix = 0; ix <= segX; ix++) {
    const x = -halfW + (ix / segX) * width;
    for (let iz = 0; iz < segZ; iz++) {
      const z0 = -halfD + (iz / segZ) * depth;
      const z1 = -halfD + ((iz + 1) / segZ) * depth;
      pushVertex(x, z0);
      pushVertex(x, z1);
    }
  }

  for (let iz = 0; iz <= segZ; iz++) {
    const z = -halfD + (iz / segZ) * depth;
    for (let ix = 0; ix < segX; ix++) {
      const x0 = -halfW + (ix / segX) * width;
      const x1 = -halfW + ((ix + 1) / segX) * width;
      pushVertex(x0, z);
      pushVertex(x1, z);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 4));
  return { geo, positions, colors, alphas };
}

const AMBIENT_THEME_PALETTES = {
  dark: {
    isDark: true,
    boltPrimary: 0xd4ff2b,
    boltPrimaryCore: 0xfcffef,
    boltAccent: 0x38efcc,
    boltAccentCore: 0xe6fff9,
    skyPrimary: 0xd4ff2b,
    skyAccent: 0x2dd4bf,
    impactPrimary: 0xf4ffd1,
    impactAccent: 0xccfbf1,
    ringPrimary: 0xd4ff2b,
    ringAccent: 0x5eead4,
    gridBase: 0x8ea4be,
    gridStrike: 0xd4ff2b,
    edgeBase: 0x94a3b8,
    edgeGlow: 0xd4ff2b,
    nodePrimary: 0xd4ff2b,
    nodeSecondary: 0xdbe2ee,
    streakRgb: [0.86, 0.96, 0.72],
    coreColor: 0xd4ff2b,
    coreEmissive: 0xa3e635,
    clearNode: 0x2dd4bf,
    warnNode: 0xf59e0b,
    conflictNode: 0xff3b5c,
    citedBeam: 0xe879f9,
  },
  light: {
    isDark: false,
    boltPrimary: 0x4d7c0f,
    boltPrimaryCore: 0x111318,
    boltAccent: 0xbe123c,
    boltAccentCore: 0x881337,
    skyPrimary: 0x4d7c0f,
    skyAccent: 0xbe123c,
    impactPrimary: 0x3f6212,
    impactAccent: 0xe11d48,
    ringPrimary: 0x4d7c0f,
    ringAccent: 0xbe123c,
    gridBase: 0x27272a,
    gridStrike: 0x4d7c0f,
    edgeBase: 0x52525b,
    edgeGlow: 0x4d7c0f,
    nodePrimary: 0x3f6212,
    nodeSecondary: 0x3f3f46,
    streakRgb: [0.2, 0.24, 0.26],
    coreColor: 0x111216,
    coreEmissive: 0x4d7c0f,
    clearNode: 0x0f766e,
    warnNode: 0xd97706,
    conflictNode: 0xbe123c,
    citedBeam: 0xa21caf,
  },
  oxblood: {
    isDark: true,
    boltPrimary: 0xea546c,
    boltPrimaryCore: 0xffeef1,
    boltAccent: 0xe8be74,
    boltAccentCore: 0xfff8e6,
    skyPrimary: 0xea546c,
    skyAccent: 0xe8be74,
    impactPrimary: 0xffd1d9,
    impactAccent: 0xfff0cc,
    ringPrimary: 0xea546c,
    ringAccent: 0xe8be74,
    gridBase: 0x8c4c5b,
    gridStrike: 0xea546c,
    edgeBase: 0x9b5a69,
    edgeGlow: 0xe8be74,
    nodePrimary: 0xea546c,
    nodeSecondary: 0xebd3d8,
    streakRgb: [0.94, 0.74, 0.78],
    coreColor: 0xea546c,
    coreEmissive: 0xb91c38,
    clearNode: 0x4ecdc4,
    warnNode: 0xe8be74,
    conflictNode: 0xff6b86,
    citedBeam: 0xdf9ce6,
  },
  gruvbox: {
    isDark: true,
    boltPrimary: 0xfabd2f,
    boltPrimaryCore: 0xfff8dc,
    boltAccent: 0x8ec07c,
    boltAccentCore: 0xecffea,
    skyPrimary: 0xfabd2f,
    skyAccent: 0xfe8019,
    impactPrimary: 0xfff0b8,
    impactAccent: 0xdff7d8,
    ringPrimary: 0xfabd2f,
    ringAccent: 0xfe8019,
    gridBase: 0x928374,
    gridStrike: 0xfabd2f,
    edgeBase: 0xa89984,
    edgeGlow: 0xfe8019,
    nodePrimary: 0xfabd2f,
    nodeSecondary: 0xebdbb2,
    streakRgb: [0.94, 0.86, 0.68],
    coreColor: 0xfabd2f,
    coreEmissive: 0xd79921,
    clearNode: 0x8ec07c,
    warnNode: 0xfe8019,
    conflictNode: 0xfb4934,
    citedBeam: 0xd3869b,
  },
  "oil-slick": {
    isDark: true,
    boltPrimary: 0x22e6d6,
    boltPrimaryCore: 0xe4fffe,
    boltAccent: 0xe848b8,
    boltAccentCore: 0xffe6f7,
    skyPrimary: 0x22e6d6,
    skyAccent: 0xa855f7,
    impactPrimary: 0xbffef9,
    impactAccent: 0xf5d0fe,
    ringPrimary: 0x22e6d6,
    ringAccent: 0xe848b8,
    gridBase: 0x5c7799,
    gridStrike: 0x22e6d6,
    edgeBase: 0x7c6aa8,
    edgeGlow: 0xc084fc,
    nodePrimary: 0x22e6d6,
    nodeSecondary: 0xd8b4fe,
    streakRgb: [0.64, 0.92, 0.96],
    coreColor: 0x22e6d6,
    coreEmissive: 0x0d9488,
    clearNode: 0x34d399,
    warnNode: 0xf7c954,
    conflictNode: 0xff6296,
    citedBeam: 0xc084fc,
  },
  grass: {
    isDark: false,
    boltPrimary: 0x1f7a2e,
    boltPrimaryCore: 0x0d3815,
    boltAccent: 0x65a30d,
    boltAccentCore: 0x365314,
    skyPrimary: 0x22702c,
    skyAccent: 0x65a30d,
    impactPrimary: 0x166534,
    impactAccent: 0x4d7c0f,
    ringPrimary: 0x22702c,
    ringAccent: 0x65a30d,
    gridBase: 0x38523d,
    gridStrike: 0x22702c,
    edgeBase: 0x4d6b53,
    edgeGlow: 0x22702c,
    nodePrimary: 0x1f7a2e,
    nodeSecondary: 0x3f5e44,
    streakRgb: [0.16, 0.42, 0.2],
    coreColor: 0x22702c,
    coreEmissive: 0x4d7c0f,
    clearNode: 0x0f766e,
    warnNode: 0xa16207,
    conflictNode: 0xb91c1c,
    citedBeam: 0x7e22ce,
  },
  nord: {
    isDark: true,
    boltPrimary: 0x88c0d0,
    boltPrimaryCore: 0xeceff4,
    boltAccent: 0x8fbcbb,
    boltAccentCore: 0xe5f5f5,
    skyPrimary: 0x88c0d0,
    skyAccent: 0x81a1c1,
    impactPrimary: 0xd8eef5,
    impactAccent: 0xd8f0ef,
    ringPrimary: 0x88c0d0,
    ringAccent: 0xb48ead,
    gridBase: 0x6b7c96,
    gridStrike: 0x88c0d0,
    edgeBase: 0x81a1c1,
    edgeGlow: 0x88c0d0,
    nodePrimary: 0x88c0d0,
    nodeSecondary: 0xd8dee9,
    streakRgb: [0.76, 0.88, 0.94],
    coreColor: 0x88c0d0,
    coreEmissive: 0x5e81ac,
    clearNode: 0xa3be8c,
    warnNode: 0xebcb8b,
    conflictNode: 0xdf7b84,
    citedBeam: 0xc4a0be,
  },
  "neon-glam": {
    isDark: true,
    boltPrimary: 0xff47b8,
    boltPrimaryCore: 0xffe8f7,
    boltAccent: 0x38f2ff,
    boltAccentCore: 0xe8feff,
    skyPrimary: 0xff47b8,
    skyAccent: 0x38f2ff,
    impactPrimary: 0xffc7ea,
    impactAccent: 0xc2fbff,
    ringPrimary: 0xff47b8,
    ringAccent: 0x38f2ff,
    gridBase: 0x8a64ad,
    gridStrike: 0xff47b8,
    edgeBase: 0xa478cc,
    edgeGlow: 0x38f2ff,
    nodePrimary: 0xff47b8,
    nodeSecondary: 0xe4ccff,
    streakRgb: [0.98, 0.68, 0.92],
    coreColor: 0xff47b8,
    coreEmissive: 0xc026d3,
    clearNode: 0x38f2ff,
    warnNode: 0xffd166,
    conflictNode: 0xff6284,
    citedBeam: 0xd8b4fe,
  },
  bamdone: {
    isDark: false,
    boltPrimary: 0xff5500,
    boltPrimaryCore: 0xffe84a,
    boltAccent: 0xe11d48,
    boltAccentCore: 0xfff7cc,
    skyPrimary: 0xff6a00,
    skyAccent: 0xffb703,
    impactPrimary: 0xff5500,
    impactAccent: 0xffd60a,
    ringPrimary: 0x111111,
    ringAccent: 0xff5500,
    gridBase: 0xc26d00,
    gridStrike: 0xff5500,
    edgeBase: 0xd97706,
    edgeGlow: 0xff5500,
    nodePrimary: 0xff5500,
    nodeSecondary: 0x111111,
    streakRgb: [1.0, 0.38, 0.02],
    coreColor: 0xff5500,
    coreEmissive: 0xff9e00,
    clearNode: 0x059669,
    warnNode: 0xd97706,
    conflictNode: 0xdc2626,
    citedBeam: 0x0284c7,
  },
};

function resolveAmbientPalette(themeOrIsDark) {
  if (typeof themeOrIsDark === "string") {
    if (AMBIENT_THEME_PALETTES[themeOrIsDark]) return AMBIENT_THEME_PALETTES[themeOrIsDark];
    if (ART_AMBIENT_PALETTES[themeOrIsDark]) return ART_AMBIENT_PALETTES[themeOrIsDark];
  }
  if (themeOrIsDark === false) return AMBIENT_THEME_PALETTES.light;
  return AMBIENT_THEME_PALETTES.dark;
}

export class AmbientField {
  constructor(canvas) {
    this.canvas = canvas;
    this.active = false;
    this.raf = null;
    this.mouseX = 0;
    this.mouseY = 0;
    this.targetX = 0;
    this.targetY = 0;
    this.pulseEnergy = 0;
    this.clock = 0;
    this.elapsed = 0;
    this._lastTime = 0;
    this._palette = AMBIENT_THEME_PALETTES.dark;
    this.isDark = true;
    this.nodes = [];
    this.edges = [];
    this.adj = [];
    this.arcs = [];
    this.nodeRings = [];
    this.strikes = [];
    this.streaks = [];
    this.pendingSurgeStrikes = [];
    this.lightningFrequency = 1.0; // 0 = off, 1 = default, up to 3.0 = max storm
    this.lightningStrength = 1.0; // 0 = off, 1 = default, up to 2.0 = max voltage
    this.reactiveLightning = true; // respond to sync progress, paper ingestion, searches & actions
    this.syncActivity = 0; // 0 idle, >0 dynamic sync storm multiplier
    this.searchActivity = 0; // 0 idle, >0 dynamic search workload storm multiplier
    this._raycaster = new THREE.Raycaster();
    this._clickNdc = new THREE.Vector2();
    this._clickPlane = new THREE.Plane();
    this._clickHit = new THREE.Vector3();
    if (!canvas || !webglSupported()) return;

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch (_) {
      this.renderer = null;
      return;
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setClearColor(0x000000, 0);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 240);
    this.camera.position.set(0, 5.2, 36);
    this.camera.lookAt(0, -0.8, 0);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    // Pre-allocated math temporaries (zero per-frame allocations)
    this._tmpDir = new THREE.Vector3();
    this._tmpPrevDir = new THREE.Vector3();
    this._tmpNextDir = new THREE.Vector3();
    this._tmpView = new THREE.Vector3();
    this._tmpSide = new THREE.Vector3();
    this._tmpAxisA = new THREE.Vector3();
    this._tmpAxisB = new THREE.Vector3();
    this._tmpStart = new THREE.Vector3();
    this._tmpEnd = new THREE.Vector3();
    this._tmpUp = new THREE.Vector3(0, 1, 0);
    this._tmpAlt = new THREE.Vector3(1, 0, 0);
    this._tmpWorld = new THREE.Vector3();
    this._localCamPos = new THREE.Vector3();
    this._gridBaseCol = new THREE.Color(0x8ea4be);
    this._gridStrikeCol = new THREE.Color(0xd4ff2b);
    this._edgeBaseCol = new THREE.Color(0x94a3b8);
    this._edgeGlowCol = new THREE.Color(0xd4ff2b);
    this._tmpCol = new THREE.Color();

    // Shared procedural textures
    this.pinTexture = createPinpointNodeTexture();
    this.flashTexture = createFlashGlowTexture();
    this.shockRingTexture = createShockRingTexture();

    // ------------------------------------------------------------------
    // Layer 1: Reactive Orthogonal Topographic Horizon Grid
    // ------------------------------------------------------------------
    this.gridOriginY = -10.8;
    this.gridOriginZ = -8.0;
    const grid = buildOrthogonalGrid(116, 72, 40, 24);
    this.gridGeo = grid.geo;
    this.gridPositions = grid.positions;
    this.gridColors = grid.colors;
    this.gridAlphas = grid.alphas;
    this.gridMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    this.gridLines = new THREE.LineSegments(this.gridGeo, this.gridMat);
    this.gridLines.position.set(0, this.gridOriginY, this.gridOriginZ);
    this.gridLines.frustumCulled = false;
    this.root.add(this.gridLines);

    // ------------------------------------------------------------------
    // Layer 2: Precision Conductor Array & High-Speed Inter-Node Zaps
    // ------------------------------------------------------------------
    this.arcGroup = new THREE.Group();
    this.root.add(this.arcGroup);

    const nodeCount = 34;
    this.nodes = [];
    this.adj = Array.from({ length: nodeCount }, () => []);
    const minSepSq = 5.6 * 5.6;

    for (let i = 0; i < nodeCount; i++) {
      let x = 0;
      let y = 0;
      let z = 0;

      // Distribute nodes along flanking corridors & upper horizon to frame the UI cleanly
      for (let attempt = 0; attempt < 28; attempt++) {
        const flank = i % 3 !== 0 ? (i % 2 === 0 ? -1 : 1) : 0;
        if (flank !== 0) {
          x = flank * (10.5 + Math.random() * 19.5);
          y = -4.5 + Math.random() * 19.5;
          z = -20 + Math.random() * 24;
        } else {
          x = (Math.random() - 0.5) * 52;
          y = 3.5 + Math.random() * 12.5;
          z = -22 + Math.random() * 24;
        }

        let tooClose = false;
        for (let k = 0; k < this.nodes.length; k++) {
          const prev = this.nodes[k].basePos;
          const dx = x - prev.x;
          const dy = y - prev.y;
          const dz = z - prev.z;
          if (dx * dx + dy * dy + dz * dz < minSepSq) {
            tooClose = true;
            break;
          }
        }
        if (!tooClose) break;
      }

      const isPrimary = i % 4 === 0;
      const baseScale = isPrimary ? 0.44 + Math.random() * 0.14 : 0.28 + Math.random() * 0.1;
      const baseOpacity = isPrimary ? 0.52 : 0.3;

      const mat = new THREE.SpriteMaterial({
        map: this.pinTexture,
        color: isPrimary ? 0xd4ff2b : 0xdbe2ee,
        transparent: true,
        opacity: baseOpacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(x, y, z);
      sprite.scale.set(baseScale, baseScale, 1);
      this.arcGroup.add(sprite);

      this.nodes.push({
        sprite,
        mat,
        basePos: new THREE.Vector3(x, y, z),
        pos: new THREE.Vector3(x, y, z),
        isPrimary,
        baseScale,
        baseOpacity,
        phase: Math.random() * Math.PI * 2,
        driftFreqX: 0.22 + Math.random() * 0.18,
        driftFreqY: 0.18 + Math.random() * 0.16,
        driftFreqZ: 0.16 + Math.random() * 0.14,
        driftAmpX: 0.22 + Math.random() * 0.32,
        driftAmpY: 0.18 + Math.random() * 0.26,
        driftAmpZ: 0.2 + Math.random() * 0.28,
        charge: 0,
        depthFade: 1,
        proxBoost: 0,
      });
    }

    // Sparse architectural filaments between nearby conductors (max degree 3)
    const maxEdgeDist = 15.5;
    const maxDegree = 3;
    const candidates = [];
    for (let i = 0; i < this.nodes.length; i++) {
      for (let j = i + 1; j < this.nodes.length; j++) {
        const d = this.nodes[i].basePos.distanceTo(this.nodes[j].basePos);
        if (d > 4.4 && d < maxEdgeDist) {
          candidates.push({ i, j, d });
        }
      }
    }
    candidates.sort((a, b) => a.d - b.d);

    const degree = new Uint8Array(this.nodes.length);
    this.edges = [];
    for (const c of candidates) {
      if (degree[c.i] >= maxDegree || degree[c.j] >= maxDegree) continue;
      const edgeIdx = this.edges.length;
      this.edges.push({ i: c.i, j: c.j, restDist: c.d });
      this.adj[c.i].push({ to: c.j, edgeIdx });
      this.adj[c.j].push({ to: c.i, edgeIdx });
      degree[c.i] += 1;
      degree[c.j] += 1;
      if (this.edges.length >= 44) break;
    }

    this.edgePositions = new Float32Array(this.edges.length * 6);
    this.edgeColors = new Float32Array(this.edges.length * 8);
    this.edgeGlow = new Float32Array(this.edges.length);
    this.edgeGeo = new THREE.BufferGeometry();
    this.edgeGeo.setAttribute("position", new THREE.BufferAttribute(this.edgePositions, 3));
    this.edgeGeo.setAttribute("color", new THREE.BufferAttribute(this.edgeColors, 4));
    this.edgeMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.edgeLines = new THREE.LineSegments(this.edgeGeo, this.edgeMat);
    this.edgeLines.frustumCulled = false;
    this.arcGroup.add(this.edgeLines);

    // Pre-allocated pool of high-speed jagged plasma arcs ("zaps") between conductors
    this.arcs = [];
    for (let i = 0; i < ARC_POOL_SIZE; i++) {
      const { geo, positions } = createRibbonGeometry(ARC_SEGS);
      const shaderMat = createBoltShaderMaterial();
      const mesh = new THREE.Mesh(geo, shaderMat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.arcGroup.add(mesh);

      const pts = Array.from({ length: ARC_SEGS + 1 }, () => new THREE.Vector3());
      this.arcs.push({
        active: false,
        mesh,
        geo,
        positions,
        shaderMat,
        pts,
        fromIdx: 0,
        toIdx: 0,
        edgeIdx: 0,
        age: 0,
        strikeTime: 0.1,
        duration: 0.42,
        hopsLeft: 0,
        chained: false,
        width: 0.15,
        peakOpacity: 0.72,
        seed: 0,
        isAccent: false,
        repathTimer: 0,
      });
    }
    this.nextArcIn = 0.4;

    // Expanding reception rings at conductor nodes
    this.nodeRings = [];
    for (let i = 0; i < NODE_RING_POOL_SIZE; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.shockRingTexture,
        color: 0xd4ff2b,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.arcGroup.add(sprite);
      this.nodeRings.push({
        active: false,
        sprite,
        mat,
        nodeIdx: 0,
        age: 0,
        duration: 0.42,
        maxScale: 1.45,
        peakOpacity: 0.3,
        isAccent: false,
      });
    }

    // ------------------------------------------------------------------
    // Layer 3: Procedural 3D Forked Sky-to-Grid Lightning Strikes
    // ------------------------------------------------------------------
    this.strikeGroup = new THREE.Group();
    this.root.add(this.strikeGroup);

    this.strikes = [];
    const groundRingGeo = new THREE.PlaneGeometry(1, 1);
    groundRingGeo.rotateX(-Math.PI / 2);

    for (let i = 0; i < STRIKE_POOL_SIZE; i++) {
      const mainRib = createRibbonGeometry(STRIKE_MAIN_SEGS);
      const mainMat = createBoltShaderMaterial();
      const mainMesh = new THREE.Mesh(mainRib.geo, mainMat);
      mainMesh.visible = false;
      mainMesh.frustumCulled = false;
      this.strikeGroup.add(mainMesh);

      const branches = [];
      for (let b = 0; b < STRIKE_BRANCH_COUNT; b++) {
        const bRib = createRibbonGeometry(STRIKE_BRANCH_SEGS);
        const bMat = createBoltShaderMaterial();
        const bMesh = new THREE.Mesh(bRib.geo, bMat);
        bMesh.visible = false;
        bMesh.frustumCulled = false;
        this.strikeGroup.add(bMesh);
        branches.push({
          active: false,
          mesh: bMesh,
          geo: bRib.geo,
          positions: bRib.positions,
          mat: bMat,
          pts: Array.from({ length: STRIKE_BRANCH_SEGS + 1 }, () => new THREE.Vector3()),
          startFrac: 0.3,
          width: 0.14,
        });
      }

      const skyFlashMat = new THREE.SpriteMaterial({
        map: this.flashTexture,
        color: 0xd4ff2b,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const skyFlash = new THREE.Sprite(skyFlashMat);
      skyFlash.visible = false;
      this.strikeGroup.add(skyFlash);

      const impactFlashMat = new THREE.SpriteMaterial({
        map: this.flashTexture,
        color: 0xf4ffd1,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const impactFlash = new THREE.Sprite(impactFlashMat);
      impactFlash.visible = false;
      this.strikeGroup.add(impactFlash);

      // Perspective-foreshortened electromagnetic ring lying flush on the horizon grid
      const groundRingMat = new THREE.MeshBasicMaterial({
        map: this.shockRingTexture,
        color: 0xd4ff2b,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const groundRing = new THREE.Mesh(groundRingGeo, groundRingMat);
      groundRing.visible = false;
      this.gridLines.add(groundRing);

      this.strikes.push({
        active: false,
        mainMesh,
        mainGeo: mainRib.geo,
        mainPositions: mainRib.positions,
        mainMat,
        mainPts: Array.from({ length: STRIKE_MAIN_SEGS + 1 }, () => new THREE.Vector3()),
        branches,
        skyFlash,
        skyFlashMat,
        impactFlash,
        impactFlashMat,
        groundRing,
        groundRingMat,
        age: 0,
        leaderTime: 0.08,
        duration: 0.72,
        impacted: false,
        isDistant: false,
        isAccent: false,
        isHero: false,
        width: 0.34,
        peakOpacity: 0.9,
        seed: 0,
        gridX: 0,
        gridZ: 0,
        impactPos: new THREE.Vector3(),
        impactEnergy: 0,
        shockRadius: 0,
        maxShockRadius: 19,
      });
    }
    this.nextStrikeIn = 0.6;

    // ------------------------------------------------------------------
    // Layer 4: Subtle High-Speed Ionized Velocity Streaks
    // ------------------------------------------------------------------
    this.streaks = [];
    this.streakPositions = new Float32Array(STREAK_COUNT * 6);
    this.streakColors = new Float32Array(STREAK_COUNT * 8);
    for (let i = 0; i < STREAK_COUNT; i++) {
      this.streaks.push({
        x: (Math.random() - 0.5) * 72,
        y: -7 + Math.random() * 24,
        z: -24 + Math.random() * 28,
        speed: 10 + Math.random() * 15,
        len: 1.8 + Math.random() * 3.0,
        dir: Math.random() < 0.5 ? 1 : -1,
        alpha: 0.055 + Math.random() * 0.095,
      });
    }
    this.streakGeo = new THREE.BufferGeometry();
    this.streakGeo.setAttribute("position", new THREE.BufferAttribute(this.streakPositions, 3));
    this.streakGeo.setAttribute("color", new THREE.BufferAttribute(this.streakColors, 4));
    this.streakMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.streakLines = new THREE.LineSegments(this.streakGeo, this.streakMat);
    this.streakLines.frustumCulled = false;
    this.root.add(this.streakLines);

    this.setTheme(true);
    this._syncEdges(0);
    this._updateStreaks(0);

    this._onResize = () => this.resize();
    this._onMove = (e) => {
      this.targetX = (e.clientX / window.innerWidth - 0.5) * 2;
      this.targetY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("resize", this._onResize);
    window.addEventListener("pointermove", this._onMove, { passive: true });
    this.resize();
    this.start();
  }

  _gridWaveHeight(gx, gz) {
    const amp = 1.05 + this.pulseEnergy * 1.1;
    return Math.sin(gx * 0.1 + this.clock) * Math.cos(gz * 0.12 + this.clock * 0.65) * amp;
  }

  _gridLocalToRoot(gx, gy, gz, outVec) {
    return outVec.set(gx, this.gridOriginY + gy, this.gridOriginZ + gz);
  }

  _applyBoltMaterialTheme(mat, isAccent) {
    const p = this._palette || AMBIENT_THEME_PALETTES.dark;
    if (p.isDark) {
      mat.blending = THREE.AdditiveBlending;
      mat.uniforms.uColor.value.setHex(isAccent ? p.boltAccent : p.boltPrimary);
      mat.uniforms.uCoreColor.value.setHex(isAccent ? p.boltAccentCore : p.boltPrimaryCore);
      mat.uniforms.uSharpness.value = 1.0;
    } else {
      mat.blending = THREE.NormalBlending;
      mat.uniforms.uColor.value.setHex(isAccent ? p.boltAccent : p.boltPrimary);
      mat.uniforms.uCoreColor.value.setHex(isAccent ? p.boltAccentCore : p.boltPrimaryCore);
      mat.uniforms.uSharpness.value = 1.25;
    }
  }

  _applyStrikeTheme(s) {
    const p = this._palette || AMBIENT_THEME_PALETTES.dark;
    this._applyBoltMaterialTheme(s.mainMat, s.isAccent);
    for (const b of s.branches) {
      this._applyBoltMaterialTheme(b.mat, s.isAccent);
    }

    const blending = p.isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    s.skyFlashMat.blending = blending;
    s.impactFlashMat.blending = blending;
    s.groundRingMat.blending = blending;
    s.skyFlashMat.color.setHex(s.isAccent ? p.skyAccent : p.skyPrimary);
    s.impactFlashMat.color.setHex(s.isAccent ? p.impactAccent : p.impactPrimary);
    s.groundRingMat.color.setHex(s.isAccent ? p.ringAccent : p.ringPrimary);
  }

  _applyRingTheme(r) {
    const p = this._palette || AMBIENT_THEME_PALETTES.dark;
    r.mat.blending = p.isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    r.mat.color.setHex(r.isAccent ? p.ringAccent : p.ringPrimary);
  }

  _updateRibbonFromPolyline(pts, positions, geo, baseWidth, taperPower, localCam) {
    const segs = pts.length - 1;
    const dir = this._tmpDir;
    const prevDir = this._tmpPrevDir;
    const nextDir = this._tmpNextDir;
    const view = this._tmpView;
    const side = this._tmpSide;

    for (let k = 0; k <= segs; k++) {
      const pt = pts[k];
      if (k === 0) {
        dir.subVectors(pts[1], pt);
      } else if (k === segs) {
        dir.subVectors(pt, pts[segs - 1]);
      } else {
        prevDir.subVectors(pt, pts[k - 1]);
        nextDir.subVectors(pts[k + 1], pt);
        if (prevDir.lengthSq() > 1e-8) prevDir.normalize();
        if (nextDir.lengthSq() > 1e-8) nextDir.normalize();
        dir.addVectors(prevDir, nextDir);
      }
      if (dir.lengthSq() < 1e-8) {
        dir.set(0, -1, 0);
      } else {
        dir.normalize();
      }

      view.subVectors(localCam, pt);
      if (view.lengthSq() > 1e-8) {
        view.normalize();
      } else {
        view.set(0, 0, 1);
      }

      side.crossVectors(dir, view);
      if (side.lengthSq() < 1e-6) {
        const ref = Math.abs(dir.y) < 0.9 ? this._tmpUp : this._tmpAlt;
        side.crossVectors(dir, ref);
      }
      side.normalize();

      const u = k / segs;
      const taper = 1.0 - taperPower * u;
      const halfW = baseWidth * Math.max(0.18, taper);
      const vOff = k * 6;
      positions[vOff] = pt.x - side.x * halfW;
      positions[vOff + 1] = pt.y - side.y * halfW;
      positions[vOff + 2] = pt.z - side.z * halfW;
      positions[vOff + 3] = pt.x + side.x * halfW;
      positions[vOff + 4] = pt.y + side.y * halfW;
      positions[vOff + 5] = pt.z + side.z * halfW;
    }

    geo.attributes.position.needsUpdate = true;
  }

  _spawnLightningStrike({ energized = false, sideHint = 0, targetRootPos = null, forceGround = true, manual = false } = {}) {
    const slot = this.strikes.find((s) => !s.active) || (manual ? this.strikes[0] : null);
    if (!slot) return;

    const isDistant = !manual && !energized && Math.random() < 0.34;
    let gx;
    let gy;
    let gz;
    let sideSign;
    let hasGroundImpact = true;

    if (targetRootPos) {
      this._tmpEnd.copy(targetRootPos);
      gx = targetRootPos.x;
      gz = targetRootPos.z - this.gridOriginZ;
      gy = this._gridWaveHeight(gx, gz);
      sideSign = targetRootPos.x >= 0 ? 1 : -1;
      hasGroundImpact = forceGround;
      if (forceGround) {
        this._gridLocalToRoot(gx, gy, gz, this._tmpEnd);
      }
    } else {
      // Bias hero strikes to left/right framing corridors so they elevate the UI without obstructing text
      sideSign = sideHint !== 0 ? Math.sign(sideHint) : Math.random() < 0.5 ? -1 : 1;
      if (isDistant) {
        gx = (Math.random() - 0.5) * 68;
        gz = -26 + Math.random() * 12;
      } else {
        gx = sideSign * (11.5 + Math.random() * 17.5);
        gz = -15 + Math.random() * 21;
      }
      gy = this._gridWaveHeight(gx, gz);
      this._gridLocalToRoot(gx, gy, gz, this._tmpEnd);
    }

    // High-altitude atmospheric origin with sleek aerodynamic slant
    const slantX = (Math.random() - 0.5) * (manual ? 6.5 : 9.0) - sideSign * (1.0 + Math.random() * 2.2);
    const slantZ = -3 - Math.random() * 6;
    const startY = Math.max(this._tmpEnd.y + 11.0, 20.5 + Math.random() * 6.5);
    this._tmpStart.set(
      this._tmpEnd.x + slantX,
      startY,
      this._tmpEnd.z + slantZ
    );

    this._tmpDir.subVectors(this._tmpEnd, this._tmpStart).normalize();
    const ref = Math.abs(this._tmpDir.x) < 0.85 ? this._tmpAlt : this._tmpUp;
    this._tmpAxisA.crossVectors(this._tmpDir, ref).normalize();
    this._tmpAxisB.crossVectors(this._tmpDir, this._tmpAxisA).normalize();

    const roughness = isDistant ? 2.2 : 2.7 + Math.random() * 1.15;
    fillLightningPath(
      slot.mainPts,
      this._tmpStart,
      this._tmpEnd,
      STRIKE_MAIN_SEGS,
      roughness,
      this._tmpAxisA,
      this._tmpAxisB
    );

    // 2-3 organic secondary forks breaking off along the upper-mid leader
    const activeBranches = isDistant ? 2 : STRIKE_BRANCH_COUNT;
    for (let bIdx = 0; bIdx < STRIKE_BRANCH_COUNT; bIdx++) {
      const br = slot.branches[bIdx];
      if (bIdx >= activeBranches) {
        br.active = false;
        br.mesh.visible = false;
        continue;
      }

      const forkMin = Math.floor(STRIKE_MAIN_SEGS * (0.16 + bIdx * 0.16));
      const forkMax = Math.floor(STRIKE_MAIN_SEGS * (0.38 + bIdx * 0.16));
      const forkK = Math.min(
        STRIKE_MAIN_SEGS - 3,
        forkMin + Math.floor(Math.random() * Math.max(1, forkMax - forkMin))
      );
      const forkStart = slot.mainPts[forkK];
      const outSign = bIdx % 2 === 0 ? 1 : -1;
      const bLen = (isDistant ? 6.0 : 7.5) + Math.random() * 5.5;

      const bEnd = this._tmpWorld
        .copy(forkStart)
        .addScaledVector(this._tmpDir, bLen * (0.72 + Math.random() * 0.25))
        .addScaledVector(this._tmpAxisA, outSign * bLen * (0.38 + Math.random() * 0.34))
        .addScaledVector(this._tmpAxisB, (Math.random() - 0.5) * bLen * 0.35);

      fillLightningPath(
        br.pts,
        forkStart,
        bEnd,
        STRIKE_BRANCH_SEGS,
        roughness * 0.44,
        this._tmpAxisA,
        this._tmpAxisB
      );
      br.active = true;
      br.startFrac = forkK / STRIKE_MAIN_SEGS;
      br.width = (isDistant ? 0.12 : 0.18) * (0.75 + Math.random() * 0.3);
      br.mesh.visible = false;
    }

    slot.active = true;
    slot.age = 0;
    slot.leaderTime = isDistant ? 0.065 : 0.075 + Math.random() * 0.03;
    slot.duration = energized ? 0.86 : isDistant ? 0.56 : 0.68 + Math.random() * 0.16;
    slot.impacted = false;
    slot.isDistant = isDistant;
    slot.isHero = energized || !isDistant;
    slot.isAccent = Math.random() < 0.22;
    slot.width = energized ? 0.44 : isDistant ? 0.22 : 0.34 + Math.random() * 0.08;
    slot.peakOpacity = energized ? 0.96 : isDistant ? 0.42 : 0.78 + Math.random() * 0.14;
    slot.seed = Math.random() * 100;
    slot.gridX = gx;
    slot.gridZ = gz;
    slot.hasGroundImpact = hasGroundImpact;
    slot.manual = Boolean(manual);
    slot.impactPos.copy(this._tmpEnd);
    slot.impactEnergy = 0;
    slot.shockRadius = 0;
    slot.maxShockRadius = energized ? 24 : isDistant ? 14 : 18 + Math.random() * 5;

    slot.mainMesh.visible = true;
    slot.skyFlash.visible = true;
    slot.skyFlash.position.copy(this._tmpStart);
    const skyScale = isDistant ? 10 : 14.5;
    slot.skyFlash.scale.set(skyScale * 1.45, skyScale * 0.72, 1);

    slot.impactFlash.visible = false;
    slot.impactFlash.position.copy(this._tmpEnd);
    slot.groundRing.visible = false;
    slot.groundRing.position.set(gx, gy + 0.08, gz);

    this._applyStrikeTheme(slot);
  }

  strikeAtClientPoint(clientX, clientY) {
    if (!this.renderer || !this.active || !this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const h = rect.height || window.innerHeight;
    if (w <= 0 || h <= 0) return;

    this._clickNdc.set(
      ((clientX - rect.left) / w) * 2 - 1,
      -(((clientY - rect.top) / h) * 2 - 1)
    );
    this.scene.updateMatrixWorld();
    this._raycaster.setFromCamera(this._clickNdc, this.camera);

    // Try intersecting the horizon grid plane first (for clicks on/below horizon)
    this._clickPlane.set(new THREE.Vector3(0, 1, 0), -this.gridOriginY);
    let hitWorld = this._raycaster.ray.intersectPlane(this._clickPlane, this._clickHit);
    let forceGround = true;

    // If click is above horizon or far behind/ahead of grid bounds, intersect a mid-depth vertical plane
    if (!hitWorld || hitWorld.z > 24 || hitWorld.z < -42 || Math.abs(hitWorld.x) > 54) {
      this._clickPlane.set(new THREE.Vector3(0, 0, 1), 6.0); // z = -6 plane
      hitWorld = this._raycaster.ray.intersectPlane(this._clickPlane, this._clickHit);
      forceGround = false;
    }
    if (!hitWorld) return;

    const localTarget = this.root.worldToLocal(hitWorld.clone());
    this.pulseEnergy = Math.max(this.pulseEnergy, 0.55);
    this._spawnLightningStrike({
      energized: true,
      targetRootPos: localTarget,
      forceGround,
      manual: true,
    });
  }

  setLightningConfig({ frequency, strength } = {}) {
    if (typeof frequency === "number" && Number.isFinite(frequency)) {
      this.lightningFrequency = Math.max(0, Math.min(3.0, frequency));
    }
    if (typeof strength === "number" && Number.isFinite(strength)) {
      this.lightningStrength = Math.max(0, Math.min(2.0, strength));
    }
    if (this.lightningFrequency <= 0.001 || this.lightningStrength <= 0.001) {
      this.pendingSurgeStrikes.length = 0;
      for (const s of this.strikes) {
        s.active = false;
        s.mainMesh.visible = false;
        s.skyFlash.visible = false;
        s.impactFlash.visible = false;
        s.groundRing.visible = false;
        s.impactEnergy = 0;
        for (const br of s.branches) {
          br.active = false;
          br.mesh.visible = false;
        }
      }
      for (const arc of this.arcs) {
        arc.active = false;
        arc.mesh.visible = false;
      }
      for (const r of this.nodeRings) {
        r.active = false;
        r.sprite.visible = false;
      }
      if (this.gridGeo) this._updateGrid();
    } else {
      const capStrike = 1.8 / this.lightningFrequency;
      const capArc = 0.6 / this.lightningFrequency;
      if (this.nextStrikeIn > capStrike) this.nextStrikeIn = capStrike * 0.35;
      if (this.nextArcIn > capArc) this.nextArcIn = capArc * 0.35;
    }
  }

  setReactiveLightning(enabled) {
    this.reactiveLightning = Boolean(enabled);
    if (!this.reactiveLightning) {
      this.syncActivity = 0;
      this.searchActivity = 0;
      this.pendingSurgeStrikes.length = 0;
    }
  }

  setSyncActivity(intensity) {
    const val = Math.max(0, Math.min(2.5, Number.isFinite(intensity) ? intensity : 0));
    this.syncActivity = this.reactiveLightning ? val : 0;
    if (this.syncActivity > 0.05) {
      this.pulseEnergy = Math.max(this.pulseEnergy, Math.min(0.65, this.syncActivity * 0.28));
    }
  }

  setSearchActivity(intensity) {
    const val = Math.max(0, Math.min(2.5, Number.isFinite(intensity) ? intensity : 0));
    this.searchActivity = this.reactiveLightning ? val : 0;
    if (this.searchActivity > 0.05) {
      this.pulseEnergy = Math.max(this.pulseEnergy, Math.min(0.85, this.searchActivity * 0.34));
      const capStrike = Math.max(0.28, 1.35 / (1 + this.searchActivity * 0.9));
      if (this.nextStrikeIn > capStrike) this.nextStrikeIn = capStrike * 0.45;
      const capArc = Math.max(0.1, 0.42 / (1 + this.searchActivity * 0.9));
      if (this.nextArcIn > capArc) this.nextArcIn = capArc * 0.45;
    }
  }

  triggerReactiveEvent(kind, magnitude = 1.0) {
    if (!this.reactiveLightning || !this.renderer || !this.active || REDUCED_MOTION) return;
    const mag = Math.max(0.25, Math.min(4.0, Number.isFinite(magnitude) ? magnitude : 1.0));
    const useManualStrength = this.lightningStrength <= 0.001;

    switch (kind) {
      case "sync_papers": {
        // Each strike represents a batch of newly ingested papers
        const count = Math.min(4, Math.max(1, Math.round(mag)));
        this.pulseEnergy = Math.max(this.pulseEnergy, Math.min(1.15, 0.45 + count * 0.16));
        const baseSide = Math.random() < 0.5 ? -1 : 1;
        this._spawnLightningStrike({
          energized: count >= 2,
          sideHint: baseSide,
          manual: useManualStrength,
        });
        for (let i = 1; i < count; i++) {
          this.pendingSurgeStrikes.push({
            delay: i * 0.24,
            sideHint: i % 2 === 0 ? baseSide : -baseSide,
            energized: count >= 3,
            manual: useManualStrength,
          });
        }
        for (let i = 0; i < Math.min(4, count + 1); i++) {
          this._spawnArc(count >= 2);
        }
        break;
      }
      case "sync_venue_done": {
        this.pulseEnergy = Math.max(this.pulseEnergy, 0.95);
        const side = Math.random() < 0.5 ? -1 : 1;
        this._spawnLightningStrike({ energized: true, sideHint: side, manual: useManualStrength });
        this.pendingSurgeStrikes.push({
          delay: 0.14,
          sideHint: -side,
          energized: true,
          manual: useManualStrength,
        });
        for (let i = 0; i < 4; i++) this._spawnArc(true);
        break;
      }
      case "search_start": {
        this.pulseEnergy = Math.max(this.pulseEnergy, 1.0);
        const side = Math.random() < 0.5 ? -1 : 1;
        this._spawnLightningStrike({ energized: true, sideHint: side, manual: useManualStrength });
        this.pendingSurgeStrikes.push({
          delay: 0.12,
          sideHint: -side,
          energized: true,
          manual: useManualStrength,
        });
        for (let i = 0; i < 4; i++) this._spawnArc(true);
        break;
      }
      case "search_stage": {
        // Workload-proportional strike fired when a search stage or live provider completes
        this.pulseEnergy = Math.max(this.pulseEnergy, Math.min(1.1, 0.42 + mag * 0.28));
        const side = Math.random() < 0.5 ? -1 : 1;
        if (mag >= 0.65) {
          this._spawnLightningStrike({
            energized: mag >= 1.15,
            sideHint: side,
            manual: useManualStrength,
          });
        }
        if (mag >= 1.6) {
          this.pendingSurgeStrikes.push({
            delay: 0.16,
            sideHint: -side,
            energized: true,
            manual: useManualStrength,
          });
        }
        const arcs = Math.min(4, Math.max(1, Math.round(1 + mag)));
        for (let i = 0; i < arcs; i++) this._spawnArc(mag >= 1.0);
        break;
      }
      case "search_complete": {
        this.pulseEnergy = Math.max(this.pulseEnergy, 0.72);
        const side = Math.random() < 0.5 ? -1 : 1;
        this._spawnLightningStrike({ energized: mag >= 1.2, sideHint: side, manual: useManualStrength });
        const arcs = Math.min(5, Math.max(2, Math.round(2 + mag)));
        for (let i = 0; i < arcs; i++) this._spawnArc(true);
        break;
      }
      case "pdf_parsed": {
        this.pulseEnergy = Math.max(this.pulseEnergy, 0.78);
        this._spawnLightningStrike({ energized: true, manual: useManualStrength });
        for (let i = 0; i < 4; i++) this._spawnArc(true);
        break;
      }
      case "ui_action":
      default: {
        this.pulseEnergy = Math.max(this.pulseEnergy, 0.38);
        this._spawnArc(true);
        if (mag >= 1.5) this._spawnArc(false);
        break;
      }
    }
  }

  _updateStrikes(dt) {
    const freq = this.lightningFrequency;
    const str = this.lightningStrength;
    const syncBoost = this.reactiveLightning
      ? Math.max(this.syncActivity, this.searchActivity)
      : 0;
    const effFreq =
      freq > 0.001
        ? Math.min(4.0, freq + syncBoost * (0.65 + 0.35 * freq))
        : syncBoost * 0.95;
    const effAmbientStr = str > 0.001 ? str : syncBoost > 0.05 ? 0.9 : 0;
    const lightningEnabled = effFreq > 0.001 && effAmbientStr > 0.001;

    for (let i = this.pendingSurgeStrikes.length - 1; i >= 0; i--) {
      const pending = this.pendingSurgeStrikes[i];
      pending.delay -= dt;
      if (pending.delay <= 0) {
        if (lightningEnabled || pending.manual || this.reactiveLightning) {
          this._spawnLightningStrike({
            energized: pending.energized !== false,
            sideHint: pending.sideHint || 0,
            manual: Boolean(pending.manual),
          });
        }
        this.pendingSurgeStrikes.splice(i, 1);
      }
    }

    if (lightningEnabled) {
      this.nextStrikeIn -= dt;
      if (this.nextStrikeIn <= 0) {
        this._spawnLightningStrike({
          energized: effAmbientStr >= 1.5 || syncBoost >= 1.2,
          manual: str <= 0.001 && syncBoost > 0.05,
        });
        if (effFreq >= 2.2 && Math.random() < 0.45) {
          this._spawnLightningStrike({
            energized: effAmbientStr >= 1.4,
            manual: str <= 0.001 && syncBoost > 0.05,
          });
        }
        const baseGap = (this.pulseEnergy > 0.2 ? 0.65 : 1.75) / effFreq;
        const jitterGap = (this.pulseEnergy > 0.2 ? 0.7 : 2.25) / effFreq;
        this.nextStrikeIn = Math.max(0.08, baseGap + Math.random() * jitterGap);
      }
    }

    this._localCamPos.copy(this.camera.position);
    this.strikeGroup.worldToLocal(this._localCamPos);

    for (const s of this.strikes) {
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.duration) {
        s.active = false;
        s.mainMesh.visible = false;
        s.skyFlash.visible = false;
        s.impactFlash.visible = false;
        s.groundRing.visible = false;
        s.impactEnergy = 0;
        for (const br of s.branches) {
          br.active = false;
          br.mesh.visible = false;
        }
        continue;
      }

      const leaderProgress = Math.min(1, s.age / s.leaderTime);
      const afterImpact = Math.max(0, s.age - s.leaderTime);
      const postFrac = afterImpact / Math.max(0.01, s.duration - s.leaderTime);

      const effStr = s.manual ? Math.max(1.0, str) : str;
      const sThemeScale = (this.isDark ? 1.0 : 0.76) * effStr;
      const sWidthScale = 0.6 + 0.4 * effStr;

      if (leaderProgress >= 1 && !s.impacted) {
        s.impacted = true;
        s.impactFlash.visible = true;
        s.groundRing.visible = s.hasGroundImpact !== false;
        if (s.isHero && lightningEnabled && Math.random() < 0.7) {
          this._spawnArc(true);
        }
      }

      // Restrained natural lightning cadence: rapid leader -> return stroke -> subtle restrike -> cool fade
      let flashEnv;
      if (leaderProgress < 1) {
        flashEnv = 0.58 + 0.42 * leaderProgress;
      } else {
        const primaryDecay = Math.exp(-postFrac * 4.4);
        const restrike = 0.28 * Math.exp(-Math.pow((postFrac - 0.21) / 0.055, 2));
        flashEnv = Math.min(1.08, primaryDecay + restrike) * (1.0 - smoothstep(0.75, 1.0, postFrac));
      }

      if (s.impacted && s.hasGroundImpact !== false) {
        const gy = this._gridWaveHeight(s.gridX, s.gridZ);
        this._gridLocalToRoot(s.gridX, gy, s.gridZ, s.impactPos);
        s.mainPts[STRIKE_MAIN_SEGS].copy(s.impactPos);
      }

      const reveal = leaderProgress < 1 ? leaderProgress : 1.18;
      const curWidth = s.width * sWidthScale * (0.55 + 0.45 * Math.min(1, flashEnv));
      const mainOpacity = Math.min(1.0, s.peakOpacity * flashEnv * sThemeScale);

      this._updateRibbonFromPolyline(
        s.mainPts,
        s.mainPositions,
        s.mainGeo,
        curWidth,
        0.28,
        this._localCamPos
      );
      s.mainMat.uniforms.uOpacity.value = mainOpacity;
      s.mainMat.uniforms.uReveal.value = reveal;
      s.mainMat.uniforms.uTipFade.value = 0.0;
      s.mainMat.uniforms.uTime.value = this.elapsed;
      s.mainMat.uniforms.uSeed.value = s.seed;

      for (const br of s.branches) {
        if (!br.active) continue;
        if (leaderProgress < br.startFrac) {
          br.mesh.visible = false;
          br.mat.uniforms.uOpacity.value = 0;
          continue;
        }
        br.mesh.visible = true;
        const bProg = Math.min(1, (leaderProgress - br.startFrac) / Math.max(0.08, 1 - br.startFrac));
        const bReveal = bProg < 1 ? bProg : 1.18;
        this._updateRibbonFromPolyline(
          br.pts,
          br.positions,
          br.geo,
          br.width * sWidthScale * (0.5 + 0.5 * flashEnv),
          0.62,
          this._localCamPos
        );
        br.mat.uniforms.uOpacity.value = Math.min(1.0, mainOpacity * 0.66);
        br.mat.uniforms.uReveal.value = bReveal;
        br.mat.uniforms.uTipFade.value = 1.0;
        br.mat.uniforms.uTime.value = this.elapsed;
        br.mat.uniforms.uSeed.value = s.seed + br.startFrac * 19.0;
      }

      s.skyFlashMat.opacity = Math.min(0.65, flashEnv * (s.isDistant ? 0.14 : 0.28) * sThemeScale);

      if (s.impacted) {
        const gy = this._gridWaveHeight(s.gridX, s.gridZ);
        s.impactFlash.position.copy(s.impactPos);

        const impactDecay = Math.exp(-postFrac * 5.2);
        const flareScale = (s.isDistant ? 4.0 : 6.6) * sWidthScale * (0.75 + 0.55 * impactDecay);
        s.impactFlash.scale.set(flareScale, flareScale * 0.65, 1);
        s.impactFlashMat.opacity = Math.min(0.95, impactDecay * (s.isDistant ? 0.34 : 0.72) * sThemeScale);

        if (s.hasGroundImpact !== false) {
          const easeOut = 1.0 - Math.pow(1.0 - postFrac, 2.7);
          s.shockRadius = easeOut * s.maxShockRadius * (0.75 + 0.25 * effStr);
          s.impactEnergy = (1.0 - postFrac) * (1.0 - postFrac) * (s.isDistant ? 0.48 : 1.0) * Math.min(1.8, effStr);

          const ringDiam = 2.0 + s.shockRadius * 1.45;
          s.groundRing.position.set(s.gridX, gy + 0.1, s.gridZ);
          s.groundRing.scale.set(ringDiam, 1, ringDiam);
          s.groundRingMat.opacity = Math.min(
            0.75,
            Math.pow(1.0 - postFrac, 1.85) * (s.isDistant ? 0.18 : 0.38) * sThemeScale
          );
        } else {
          s.impactEnergy = 0;
          s.groundRing.visible = false;
        }
      }
    }
  }

  _spawnNodeRing(nodeIdx, isAccent, energized = false) {
    const slot = this.nodeRings.find((r) => !r.active);
    if (!slot) return;
    slot.active = true;
    slot.nodeIdx = nodeIdx;
    slot.age = 0;
    slot.duration = energized ? 0.52 : 0.4 + Math.random() * 0.12;
    slot.maxScale = energized ? 1.85 : 1.25 + Math.random() * 0.35;
    slot.peakOpacity = (this.isDark ? 0.3 : 0.22) * (energized ? 1.3 : 1.0);
    slot.isAccent = isAccent;
    slot.sprite.visible = true;
    slot.sprite.position.copy(this.nodes[nodeIdx].pos);
    this._applyRingTheme(slot);
  }

  _buildArcPolyline(arc) {
    const a = this.nodes[arc.fromIdx].pos;
    const b = this.nodes[arc.toIdx].pos;
    this._tmpDir.subVectors(b, a);
    const dist = this._tmpDir.length();
    if (dist < 0.001) return;
    this._tmpDir.divideScalar(dist);

    const ref = Math.abs(this._tmpDir.y) < 0.9 ? this._tmpUp : this._tmpAlt;
    this._tmpAxisA.crossVectors(this._tmpDir, ref).normalize();
    this._tmpAxisB.crossVectors(this._tmpDir, this._tmpAxisA).normalize();

    const roughness = Math.min(1.65, dist * 0.115);
    fillLightningPath(arc.pts, a, b, ARC_SEGS, roughness, this._tmpAxisA, this._tmpAxisB);
  }

  _spawnArc(energized = false, fromEdge = null) {
    if (!this.edges.length) return;
    const slot = this.arcs.find((a) => !a.active);
    if (!slot) return;

    let edgeIdx;
    let fromIdx;
    let toIdx;

    if (fromEdge) {
      edgeIdx = fromEdge.edgeIdx;
      fromIdx = fromEdge.fromIdx;
      toIdx = fromEdge.toIdx;
    } else {
      edgeIdx = Math.floor(Math.random() * this.edges.length);
      if (!energized && Math.random() < 0.4) {
        let bestProx = 0.06;
        for (let tries = 0; tries < 6; tries++) {
          const candIdx = Math.floor(Math.random() * this.edges.length);
          const ce = this.edges[candIdx];
          const prox = Math.max(this.nodes[ce.i].proxBoost, this.nodes[ce.j].proxBoost);
          if (prox > bestProx) {
            bestProx = prox;
            edgeIdx = candIdx;
          }
        }
      }
      const edge = this.edges[edgeIdx];
      const reverse = Math.random() < 0.5;
      fromIdx = reverse ? edge.j : edge.i;
      toIdx = reverse ? edge.i : edge.j;
    }

    slot.active = true;
    slot.fromIdx = fromIdx;
    slot.toIdx = toIdx;
    slot.edgeIdx = edgeIdx;
    slot.age = 0;
    slot.strikeTime = energized ? 0.075 : 0.095 + Math.random() * 0.045;
    slot.duration = energized ? 0.42 : 0.34 + Math.random() * 0.14;
    slot.hopsLeft = fromEdge
      ? fromEdge.hopsLeft
      : Math.random() < (energized ? 0.78 : 0.52)
        ? 1 + Math.floor(Math.random() * 2)
        : 0;
    slot.chained = false;
    slot.width = energized ? 0.22 : 0.14 + Math.random() * 0.045;
    slot.peakOpacity = energized ? 0.84 : 0.52 + Math.random() * 0.18;
    slot.seed = Math.random() * 100;
    slot.isAccent = fromEdge ? fromEdge.isAccent : Math.random() < 0.2;
    slot.repathTimer = 0.065;
    slot.mesh.visible = true;

    this._applyBoltMaterialTheme(slot.shaderMat, slot.isAccent);
    this._buildArcPolyline(slot);
    this.nodes[fromIdx].charge = Math.max(this.nodes[fromIdx].charge, energized ? 0.95 : 0.6);
  }

  _updateArcs(dt) {
    if (!this.edges.length) return;

    const freq = this.lightningFrequency;
    const str = this.lightningStrength;
    const syncBoost = this.reactiveLightning
      ? Math.max(this.syncActivity, this.searchActivity)
      : 0;
    const effFreq =
      freq > 0.001
        ? Math.min(4.0, freq + syncBoost * (0.65 + 0.35 * freq))
        : syncBoost * 0.95;
    const effStr = str > 0.001 ? str : this.reactiveLightning ? 0.95 : 0;
    const lightningEnabled = effFreq > 0.001 && effStr > 0.001;

    if (lightningEnabled) {
      this.nextArcIn -= dt;
      if (this.nextArcIn <= 0) {
        this._spawnArc(effStr >= 1.5 || syncBoost >= 1.0);
        if (effFreq >= 2.2) this._spawnArc(effStr >= 1.5);
        const baseGap = (this.pulseEnergy > 0.15 ? 0.14 : 0.52) / effFreq;
        const jitterGap = (this.pulseEnergy > 0.15 ? 0.18 : 0.68) / effFreq;
        this.nextArcIn = Math.max(0.05, baseGap + Math.random() * jitterGap);
      }
    }

    this._localCamPos.copy(this.camera.position);
    this.arcGroup.worldToLocal(this._localCamPos);
    const themeScale = (this.isDark ? 1.0 : 0.78) * effStr;
    const widthScale = 0.65 + 0.35 * effStr;

    for (const arc of this.arcs) {
      if (!arc.active) continue;
      arc.age += dt;
      if (arc.age >= arc.duration) {
        arc.active = false;
        arc.mesh.visible = false;
        continue;
      }

      const leaderProg = Math.min(1, arc.age / arc.strikeTime);
      const postFrac = Math.max(0, arc.age - arc.strikeTime) / Math.max(0.01, arc.duration - arc.strikeTime);

      if (leaderProg >= 1 && !arc.chained) {
        arc.chained = true;
        const dest = arc.toIdx;
        this.nodes[dest].charge = Math.max(this.nodes[dest].charge, 0.9);
        this._spawnNodeRing(dest, arc.isAccent, this.pulseEnergy > 0.2);

        if (arc.hopsLeft > 0) {
          const neighbors = this.adj[dest];
          const choices = neighbors ? neighbors.filter((nb) => nb.to !== arc.fromIdx) : [];
          if (choices.length) {
            const next = choices[Math.floor(Math.random() * choices.length)];
            this._spawnArc(this.pulseEnergy > 0.2, {
              edgeIdx: next.edgeIdx,
              fromIdx: dest,
              toIdx: next.to,
              hopsLeft: arc.hopsLeft - 1,
              isAccent: arc.isAccent,
            });
          }
        }
      }

      // Authentic live electrical crackle via subtle micro-repathing during discharge
      arc.repathTimer -= dt;
      if (arc.repathTimer <= 0 && postFrac < 0.55) {
        arc.repathTimer = 0.075 + Math.random() * 0.04;
        this._buildArcPolyline(arc);
      } else {
        arc.pts[0].copy(this.nodes[arc.fromIdx].pos);
        arc.pts[ARC_SEGS].copy(this.nodes[arc.toIdx].pos);
      }

      const env =
        leaderProg < 1
          ? 0.65 + 0.35 * leaderProg
          : Math.exp(-postFrac * 3.8) * (1.0 - smoothstep(0.72, 1.0, postFrac));
      const depthAvg = 0.5 * (this.nodes[arc.fromIdx].depthFade + this.nodes[arc.toIdx].depthFade);

      this.edgeGlow[arc.edgeIdx] = Math.max(this.edgeGlow[arc.edgeIdx], env * 0.95);

      this._updateRibbonFromPolyline(
        arc.pts,
        arc.positions,
        arc.geo,
        arc.width * widthScale * (0.55 + 0.45 * env),
        0.15,
        this._localCamPos
      );
      arc.shaderMat.uniforms.uOpacity.value = Math.min(0.98, arc.peakOpacity * env * depthAvg * themeScale);
      arc.shaderMat.uniforms.uReveal.value = leaderProg < 1 ? leaderProg : 1.18;
      arc.shaderMat.uniforms.uTipFade.value = 0.0;
      arc.shaderMat.uniforms.uTime.value = this.elapsed;
      arc.shaderMat.uniforms.uSeed.value = arc.seed;
    }

    for (const r of this.nodeRings) {
      if (!r.active) continue;
      r.age += dt;
      const t = r.age / r.duration;
      if (t >= 1) {
        r.active = false;
        r.sprite.visible = false;
        continue;
      }
      const easeOut = 1 - Math.pow(1 - t, 3);
      const scale = 0.22 + easeOut * r.maxScale;
      r.sprite.position.copy(this.nodes[r.nodeIdx].pos);
      r.sprite.scale.set(scale, scale, 1);
      r.mat.opacity = r.peakOpacity * Math.pow(1 - t, 1.9) * this.nodes[r.nodeIdx].depthFade;
    }
  }

  _syncEdges(dt) {
    const posArr = this.edgePositions;
    const colArr = this.edgeColors;
    const baseOpacity = this.isDark ? 0.075 : 0.065;
    const decay = dt > 0 ? Math.exp(-dt * 4.2) : 1;

    for (let idx = 0; idx < this.edges.length; idx++) {
      const e = this.edges[idx];
      const nA = this.nodes[e.i];
      const nB = this.nodes[e.j];
      const a = nA.pos;
      const b = nB.pos;

      const pOff = idx * 6;
      posArr[pOff] = a.x;
      posArr[pOff + 1] = a.y;
      posArr[pOff + 2] = a.z;
      posArr[pOff + 3] = b.x;
      posArr[pOff + 4] = b.y;
      posArr[pOff + 5] = b.z;

      this.edgeGlow[idx] *= decay;
      const glow = this.edgeGlow[idx];
      const distFade = 1.0 - smoothstep(6.0, 15.5, e.restDist) * 0.65;
      const prox = Math.max(nA.proxBoost, nB.proxBoost);

      this._tmpCol
        .copy(this._edgeBaseCol)
        .lerp(this._edgeGlowCol, Math.min(1, glow * 0.9 + prox * 0.45));

      const aA = Math.min(0.42, baseOpacity * distFade * nA.depthFade + glow * 0.24 + prox * 0.06);
      const aB = Math.min(0.42, baseOpacity * distFade * nB.depthFade + glow * 0.24 + prox * 0.06);

      const cOff = idx * 8;
      colArr[cOff] = this._tmpCol.r;
      colArr[cOff + 1] = this._tmpCol.g;
      colArr[cOff + 2] = this._tmpCol.b;
      colArr[cOff + 3] = aA;
      colArr[cOff + 4] = this._tmpCol.r;
      colArr[cOff + 5] = this._tmpCol.g;
      colArr[cOff + 6] = this._tmpCol.b;
      colArr[cOff + 7] = aB;
    }

    this.edgeGeo.attributes.position.needsUpdate = true;
    this.edgeGeo.attributes.color.needsUpdate = true;
  }

  _updateStreaks(dt) {
    const pos = this.streakPositions;
    const col = this.streakColors;
    const speedBoost = 1 + this.pulseEnergy * 2.4;
    const p = this._palette || AMBIENT_THEME_PALETTES.dark;
    const [r, g, b] = p.streakRgb;
    const themeAlpha = this.isDark ? 1.0 : 0.65;

    for (let i = 0; i < STREAK_COUNT; i++) {
      const st = this.streaks[i];
      if (dt > 0) {
        st.x += st.dir * st.speed * speedBoost * dt;
        if (st.x > 38) {
          st.x = -38;
          st.y = -7 + Math.random() * 24;
        } else if (st.x < -38) {
          st.x = 38;
          st.y = -7 + Math.random() * 24;
        }
      }

      const len = st.len * (1 + this.pulseEnergy * 0.85);
      const pOff = i * 6;
      pos[pOff] = st.x;
      pos[pOff + 1] = st.y;
      pos[pOff + 2] = st.z;
      pos[pOff + 3] = st.x - st.dir * len;
      pos[pOff + 4] = st.y;
      pos[pOff + 5] = st.z;

      const edgeFade = 1.0 - smoothstep(24, 37, Math.abs(st.x));
      const headAlpha = st.alpha * edgeFade * themeAlpha * (1 + this.pulseEnergy * 0.75);
      const cOff = i * 8;
      col[cOff] = r;
      col[cOff + 1] = g;
      col[cOff + 2] = b;
      col[cOff + 3] = headAlpha;
      col[cOff + 4] = r;
      col[cOff + 5] = g;
      col[cOff + 6] = b;
      col[cOff + 7] = 0;
    }

    this.streakGeo.attributes.position.needsUpdate = true;
    this.streakGeo.attributes.color.needsUpdate = true;
  }

  _updateGrid() {
    const gPos = this.gridPositions;
    const gCol = this.gridColors;
    const gAlpha = this.gridAlphas;
    const baseCol = this._gridBaseCol;
    const strikeCol = this._gridStrikeCol;

    const activeImpacts = [];
    for (const s of this.strikes) {
      if (s.active && s.impacted && s.impactEnergy > 0.01) {
        activeImpacts.push(s);
      }
    }

    const vertCount = gAlpha.length;
    for (let i = 0; i < vertCount; i++) {
      const pOff = i * 3;
      const gx = gPos[pOff];
      const gz = gPos[pOff + 2];
      let gy = this._gridWaveHeight(gx, gz);

      let glow = 0;
      for (let k = 0; k < activeImpacts.length; k++) {
        const imp = activeImpacts[k];
        const dx = gx - imp.gridX;
        const dz = gz - imp.gridZ;
        const dSq = dx * dx + dz * dz;
        const maxR = imp.maxShockRadius + 6;
        if (dSq > maxR * maxR) continue;

        const dist = Math.sqrt(dSq);
        const ringDelta = (dist - imp.shockRadius) * 0.34;
        const ringPulse = Math.exp(-ringDelta * ringDelta);
        const coreBloom = Math.exp(-dSq * 0.018);
        const contrib = (ringPulse * 0.88 + coreBloom * 0.95) * imp.impactEnergy;
        glow += contrib;
        gy += ringPulse * imp.impactEnergy * 0.65;
      }

      gPos[pOff + 1] = gy;

      const cOff = i * 4;
      if (glow > 0.005) {
        const gClamped = Math.min(1, glow);
        gCol[cOff] = baseCol.r + (strikeCol.r - baseCol.r) * gClamped;
        gCol[cOff + 1] = baseCol.g + (strikeCol.g - baseCol.g) * gClamped;
        gCol[cOff + 2] = baseCol.b + (strikeCol.b - baseCol.b) * gClamped;
        gCol[cOff + 3] = Math.min(1.0, gAlpha[i] * (1.0 + gClamped * 3.8));
      } else {
        gCol[cOff] = baseCol.r;
        gCol[cOff + 1] = baseCol.g;
        gCol[cOff + 2] = baseCol.b;
        gCol[cOff + 3] = gAlpha[i];
      }
    }

    this.gridGeo.attributes.position.needsUpdate = true;
    this.gridGeo.attributes.color.needsUpdate = true;
  }

  pulse() {
    if (this.lightningFrequency <= 0.001 || this.lightningStrength <= 0.001) {
      this.pulseEnergy = 0.25;
      return;
    }
    this.pulseEnergy = Math.min(1.6, 0.7 + 0.3 * this.lightningStrength);
    if (!REDUCED_MOTION) {
      const firstSide = Math.random() < 0.5 ? -1 : 1;
      this._spawnLightningStrike({ energized: true, sideHint: firstSide });
      this.pendingSurgeStrikes.push({ delay: 0.12, sideHint: -firstSide });
      if (this.lightningFrequency >= 2.0) {
        this.pendingSurgeStrikes.push({ delay: 0.24, sideHint: firstSide });
      }
      const arcCount = Math.min(8, Math.max(2, Math.round(4 * this.lightningFrequency)));
      for (let i = 0; i < arcCount; i++) {
        this._spawnArc(true);
      }
    }
  }

  setTheme(themeOrIsDark) {
    const p = resolveAmbientPalette(themeOrIsDark);
    this._palette = p;
    this.isDark = p.isDark;
    if (!this.gridMat) return;

    const blending = p.isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
    this._gridBaseCol.setHex(p.gridBase);
    this._gridStrikeCol.setHex(p.gridStrike);
    this.gridMat.opacity = p.isDark ? 0.14 : 0.11;
    this.gridMat.blending = blending;

    this._edgeBaseCol.setHex(p.edgeBase);
    this._edgeGlowCol.setHex(p.edgeGlow);
    this.edgeMat.blending = blending;
    this.streakMat.blending = blending;

    for (const n of this.nodes) {
      n.mat.color.setHex(n.isPrimary ? p.nodePrimary : p.nodeSecondary);
      n.mat.opacity = p.isDark ? n.baseOpacity : n.baseOpacity * 0.82;
      n.mat.blending = blending;
    }

    for (const s of this.strikes) {
      this._applyStrikeTheme(s);
    }
    for (const arc of this.arcs) {
      this._applyBoltMaterialTheme(arc.shaderMat, arc.isAccent);
    }
    for (const r of this.nodeRings) {
      this._applyRingTheme(r);
    }
    this._updateGrid();
    this._syncEdges(0);
    this._updateStreaks(0);
  }

  resize() {
    if (!this.renderer || !this.canvas) return;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(h, 1);
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (!this.renderer || this.active) return;
    this.active = true;
    this._lastTime = performance.now();
    const tick = (now) => {
      if (!this.active) return;
      this.raf = requestAnimationFrame(tick);

      const dt = Math.min(Math.max(((now || performance.now()) - this._lastTime) / 1000, 0.001), 0.05);
      this._lastTime = now || performance.now();

      this.mouseX += (this.targetX - this.mouseX) * 0.045;
      this.mouseY += (this.targetY - this.mouseY) * 0.045;
      this.pulseEnergy *= Math.exp(-dt * 3.0);

      if (!REDUCED_MOTION) {
        this.elapsed += dt;
        this.clock += dt * (0.78 + this.pulseEnergy * 2.2);

        this.root.rotation.x = this.mouseY * 0.065;
        this.root.rotation.y = this.mouseX * 0.085;
        this.arcGroup.rotation.y = Math.sin(this.elapsed * 0.14) * 0.06;
        this.gridMat.opacity = (this.isDark ? 0.14 : 0.11) + this.pulseEnergy * 0.08;

        this.scene.updateMatrixWorld();

        const themeOpacityScale = this.isDark ? 1.0 : 0.8;
        const t = this.elapsed;
        const cursorNdcX = this.mouseX;
        const cursorNdcY = -this.mouseY;

        for (const n of this.nodes) {
          n.pos.set(
            n.basePos.x + Math.sin(t * n.driftFreqX + n.phase) * n.driftAmpX,
            n.basePos.y + Math.cos(t * n.driftFreqY + n.phase * 1.3) * n.driftAmpY,
            n.basePos.z + Math.sin(t * n.driftFreqZ + n.phase * 0.7) * n.driftAmpZ
          );
          n.sprite.position.copy(n.pos);

          this._tmpWorld.copy(n.pos).applyMatrix4(this.arcGroup.matrixWorld);
          n.depthFade = smoothstep(-26, 12, this._tmpWorld.z) * 0.7 + 0.3;

          this._tmpWorld.project(this.camera);
          const dx = this._tmpWorld.x - cursorNdcX;
          const dy = this._tmpWorld.y - cursorNdcY;
          const cursorDist = Math.sqrt(dx * dx + dy * dy);
          n.proxBoost = (1.0 - smoothstep(0.05, 0.38, cursorDist)) * 0.35;

          const centerDist = Math.sqrt(
            this._tmpWorld.x * this._tmpWorld.x * 0.72 + this._tmpWorld.y * this._tmpWorld.y
          );
          const centerMask = 0.62 + 0.38 * smoothstep(0.18, 0.76, centerDist);

          n.charge *= Math.exp(-dt * 4.5);
          const scale = n.baseScale * (1 + n.charge * 0.6 + n.proxBoost * 0.25 + this.pulseEnergy * 0.18);
          n.sprite.scale.set(scale, scale, 1);
          n.mat.opacity = Math.min(
            0.95,
            n.baseOpacity * n.depthFade * centerMask * themeOpacityScale +
              n.charge * 0.45 +
              n.proxBoost * 0.24
          );
        }

        this._updateStrikes(dt);
        this._updateArcs(dt);
        this._updateGrid();
        this._syncEdges(dt);
        this._updateStreaks(dt);
      }

      this.renderer.render(this.scene, this.camera);
    };
    tick(this._lastTime);
  }

  pause() {
    this.active = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }
}

// ======================================================================
// 2. Cyber-Noir 3D Reviewer Constellation (Interactive Results "3D Map")
// ======================================================================
export class ReviewerConstellation {
  constructor(container, { onHover, onSelect } = {}) {
    this.container = container;
    this.onHover = onHover || (() => {});
    this.onSelect = onSelect || (() => {});
    this.supported = webglSupported();
    this.nodes = [];
    this.hoveredNode = null;
    this.isDark = true;
    this.running = false;
    this.raf = null;

    this.theta = 0.6;
    this.phi = 1.14;
    this.radius = 44;
    this.targetTheta = 0.6;
    this.targetPhi = 1.14;
    this.targetRadius = 29;
    this.dragging = false;
    this.dragMoved = false;
    this.lastPtr = { x: 0, y: 0 };
    this.autoRotate = !REDUCED_MOTION;

    if (!this.supported || !container) return;

    this.canvas = document.createElement("canvas");
    this.canvas.className = "constellation-canvas";
    container.appendChild(this.canvas);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 240);

    // Warm studio key + electric rim lighting
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const keyLight = new THREE.DirectionalLight(0xfef08a, 1.25);
    keyLight.position.set(16, 22, 18);
    this.scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xff3b5c, 0.85);
    rimLight.position.set(-18, -8, -14);
    this.scene.add(rimLight);

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2(-9, -9);

    this._bindEvents();
    this.resize();
  }

  _bindEvents() {
    this.canvas.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.dragMoved = false;
      this.autoRotate = false;
      this.lastPtr = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture?.(e.pointerId);
    });

    this.canvas.addEventListener("pointermove", (e) => {
      const rect = this.canvas.getBoundingClientRect();
      this.pointerNDC.x = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
      this.pointerNDC.y = -((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 + 1;

      if (this.dragging) {
        const dx = e.clientX - this.lastPtr.x;
        const dy = e.clientY - this.lastPtr.y;
        if (Math.abs(dx) + Math.abs(dy) > 3) this.dragMoved = true;
        this.targetTheta -= dx * 0.0075;
        this.targetPhi = Math.max(0.28, Math.min(Math.PI - 0.28, this.targetPhi - dy * 0.0075));
        this.lastPtr = { x: e.clientX, y: e.clientY };
        this.onHover(null, e.clientX, e.clientY);
        return;
      }

      this._updateHover(e.clientX, e.clientY);
    });

    this.canvas.addEventListener("pointerup", (e) => {
      const wasDrag = this.dragMoved;
      this.dragging = false;
      if (!wasDrag && this.hoveredNode) {
        this.onSelect(this.hoveredNode.candidate);
      }
      this.canvas.releasePointerCapture?.(e.pointerId);
    });

    this.canvas.addEventListener("pointerleave", () => {
      this.dragging = false;
      this._clearHover();
    });

    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        this.targetRadius = Math.max(13, Math.min(54, this.targetRadius + e.deltaY * 0.025));
      },
      { passive: false }
    );

    if (typeof ResizeObserver !== "undefined") {
      this._ro = new ResizeObserver(() => this.resize());
      this._ro.observe(this.container);
    }
    window.addEventListener("resize", () => this.resize());
  }

  setTheme(themeOrIsDark) {
    this._palette = resolveAmbientPalette(themeOrIsDark);
    this.isDark = this._palette.isDark;
  }

  resetCamera() {
    this.targetTheta = 0.6;
    this.targetPhi = 1.14;
    this.targetRadius = 29;
    this.autoRotate = !REDUCED_MOTION;
  }

  resize() {
    if (!this.renderer || !this.container) return;
    const w = this.container.clientWidth || 720;
    const h = this.container.clientHeight || 480;
    if (w < 10 || h < 10) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setData(publications, pinnedSet = new Set()) {
    if (!this.supported || !this.worldGroup) return;

    while (this.worldGroup.children.length) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.nodes = [];
    this.hoveredNode = null;

    // Smooth camera fly-in on new dataset
    this.radius = 40;
    this.targetRadius = 28;

    const p = this._palette || AMBIENT_THEME_PALETTES.dark;

    // 1. Theme-Accent Faceted Query / Portfolio Core + Wireframe Cage
    const coreGeo = new THREE.OctahedronGeometry(1.65, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: p.coreColor,
      emissive: p.coreEmissive,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.35,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.worldGroup.add(this.coreMesh);

    const haloGeo = new THREE.IcosahedronGeometry(2.45, 1);
    const haloMat = new THREE.MeshBasicMaterial({
      color: p.coreColor,
      transparent: true,
      opacity: 0.18,
      wireframe: true,
    });
    this.coreHalo = new THREE.Mesh(haloGeo, haloMat);
    this.worldGroup.add(this.coreHalo);

    // 2. Polar telemetry distance rings + subtle axis ticks
    [6.5, 11.5, 16.5].forEach((r, idx) => {
      const ringGeo = new THREE.RingGeometry(r - 0.035, r + 0.035, 120);
      const ringMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? p.coreColor : 0x71717a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: idx === 0 ? 0.24 : 0.18,
      });
      const mesh = new THREE.Mesh(ringGeo, ringMat);
      mesh.rotation.x = Math.PI / 2;
      this.worldGroup.add(mesh);
    });

    // Subtle polar crosshairs
    const crossGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-18, 0, 0),
      new THREE.Vector3(18, 0, 0),
      new THREE.Vector3(0, 0, -18),
      new THREE.Vector3(0, 0, 18),
    ]);
    this.worldGroup.add(
      new THREE.LineSegments(
        crossGeo,
        new THREE.LineBasicMaterial({ color: 0x52525b, transparent: true, opacity: 0.22 })
      )
    );

    // 3. Publication stars — distance = relevance match, sector = research domain, height = year
    const list = (publications || []).slice(0, 80);
    const maxScore = Math.max(...list.map((item) => item.matchScore ?? 50), 1);
    const minScore = Math.min(...list.map((item) => item.matchScore ?? 0), 0);
    const span = Math.max(maxScore - minScore, 14);
    const years = list.map((item) => item.year || 2020);
    const minYear = Math.min(...years, 2009);
    const maxYear = Math.max(...years, 2027);
    const yearSpan = Math.max(maxYear - minYear, 1);

    const domainSectors = {
      "Pursuit-Evasion": 0,
      "Guidance & Control": (Math.PI * 2) / 4,
      "Swarms & ISR": Math.PI,
      "Optimal Control": (Math.PI * 3) / 2,
    };

    const sphereGeo = new THREE.SphereGeometry(1, 24, 24);
    const haloRingGeo = new THREE.TorusGeometry(1.48, 0.1, 10, 32);

    list.forEach((pub, idx) => {
      const score = pub.matchScore ?? 50;
      const norm = (score - minScore) / span;
      const dist = 16.6 - norm * 10.2 + (idx % 3) * 0.35;

      const sectorOffset = domainSectors[pub.domain] ?? 0;
      const angle = sectorOffset + (idx * 0.6180339887) * Math.PI * 0.85;
      const yearNorm = ((pub.year || 2020) - minYear) / yearSpan;
      const y = (yearNorm - 0.5) * 8.2 + Math.sin(idx * 1.4) * 0.7;

      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      const isPinned = pinnedSet.has(pub.id);
      const isFeatured = Boolean(pub.featured);
      const isLead = Boolean(pub.isLeadAuthor);
      const venueGroup = pub.venueGroup || "Other";

      const baseColor =
        isPinned || isFeatured
          ? p.coreColor
          : venueGroup === "AIAA"
          ? p.clearNode
          : venueGroup === "IEEE"
          ? p.warnNode
          : venueGroup === "Journal"
          ? p.citedBeam
          : p.conflictNode;

      const authorCount = (pub.authors || []).length || 1;
      const nodeScale = 0.48 + Math.min(0.55, (authorCount / 10) * 0.28 + norm * 0.28 + (isFeatured ? 0.18 : 0));

      const mat = new THREE.MeshStandardMaterial({
        color: baseColor,
        emissive: baseColor,
        emissiveIntensity: isPinned || isFeatured ? 0.68 : 0.34,
        roughness: 0.2,
        metalness: 0.25,
      });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(x, y, z);
      mesh.scale.setScalar(nodeScale);
      this.worldGroup.add(mesh);

      // Orbital halo for Featured or First-Author publications
      if (isFeatured || isLead || isPinned) {
        const halo = new THREE.Mesh(
          haloRingGeo,
          new THREE.MeshBasicMaterial({
            color: p.coreColor,
            transparent: true,
            opacity: isFeatured || isPinned ? 0.9 : 0.65,
          })
        );
        halo.rotation.x = Math.PI / 2.4;
        mesh.add(halo);
      }

      const beamGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(x, y, z),
      ]);
      const beamColor = isFeatured || isPinned ? p.coreColor : baseColor;
      const baseOpacity = isFeatured || isPinned ? 0.48 : norm > 0.72 ? 0.28 : 0.14;
      const beamMat = new THREE.LineBasicMaterial({
        color: beamColor,
        transparent: true,
        opacity: baseOpacity,
      });
      const beam = new THREE.Line(beamGeo, beamMat);
      this.worldGroup.add(beam);

      const record = {
        mesh,
        beam,
        beamMat,
        baseOpacity,
        baseScale: nodeScale,
        candidate: pub,
        rank: idx + 1,
      };
      mesh.userData.record = record;
      this.nodes.push(record);
    });
  }

  _updateHover(clientX, clientY) {
    if (!this.nodes.length) return;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.nodes.map((n) => n.mesh),
      false
    );
    const hitRec = hits.length ? hits[0].object.userData.record : null;

    if (this.hoveredNode && this.hoveredNode !== hitRec) {
      this.hoveredNode.mesh.scale.setScalar(this.hoveredNode.baseScale);
      this.hoveredNode.beamMat.opacity = this.hoveredNode.baseOpacity;
    }

    this.hoveredNode = hitRec;
    if (hitRec) {
      hitRec.mesh.scale.setScalar(hitRec.baseScale * 1.44);
      hitRec.beamMat.opacity = 0.88;
      this.canvas.style.cursor = "pointer";
      this.onHover(hitRec, clientX, clientY);
    } else {
      this.canvas.style.cursor = this.dragging ? "grabbing" : "grab";
      this.onHover(null, clientX, clientY);
    }
  }

  _clearHover() {
    if (this.hoveredNode) {
      this.hoveredNode.mesh.scale.setScalar(this.hoveredNode.baseScale);
      this.hoveredNode.beamMat.opacity = this.hoveredNode.baseOpacity;
      this.hoveredNode = null;
    }
    this.onHover(null, 0, 0);
  }

  start() {
    if (!this.supported || !this.renderer || this.running) return;
    this.running = true;
    this.resize();
    const animate = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(animate);

      if (this.autoRotate && !this.dragging && !this.hoveredNode) {
        this.targetTheta += 0.002;
      }

      this.theta += (this.targetTheta - this.theta) * 0.075;
      this.phi += (this.targetPhi - this.phi) * 0.075;
      this.radius += (this.targetRadius - this.radius) * 0.07;

      const sinPhi = Math.sin(this.phi);
      this.camera.position.set(
        this.radius * sinPhi * Math.sin(this.theta),
        this.radius * Math.cos(this.phi),
        this.radius * sinPhi * Math.cos(this.theta)
      );
      this.camera.lookAt(0, 0, 0);

      if (this.coreMesh && !REDUCED_MOTION) {
        this.coreMesh.rotation.y += 0.007;
        this.coreHalo.rotation.y -= 0.004;
        this.coreHalo.rotation.z += 0.002;
      }

      this.renderer.render(this.scene, this.camera);
    };
    animate();
  }

  pause() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
  }
}
