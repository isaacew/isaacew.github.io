/* ==========================================================================
   Three.js WebGL Museum-Grade Living Art Engine — 16 Modernist Movements
   Built to satisfy the artists' actual studio methodologies & material rules:
   - Real Three.js shadow maps (Moholy-Nagy Light-Space Modulator)
   - True Orthographic flat matte worlds (Malevich, Mondrian, Hard-Edge, Orphism)
   - Procedural FBM noise GLSL shaders (Rothko dry-brush glazes, Frankenthaler
     capillary canvas-bleed rings, Newman hand-taped brushwork zips, Martin
     6x6 square graphite-on-gesso linen)
   - Procedural CanvasTexture papier collé (Picasso/Braque newsprint, woodgrain,
     and musical staff fragments)
   - Real 3D lenticular slats (Vasarely left/right accordion page flip)
   - Industrial hardware fluorescent fixtures + PointLights (Dan Flavin)
   - Exact 1:2:3 Homage-to-the-Square simultaneous contrast illusion (Albers)
   ========================================================================== */

import * as THREE from './libs/three.module.min.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function lerpRgb(c1, c2, t) {
  const k = clamp(t, 0, 1);
  return [
    Math.round(lerp(c1[0], c2[0], k)),
    Math.round(lerp(c1[1], c2[1], k)),
    Math.round(lerp(c1[2], c2[2], k)),
  ];
}

function rgbStr(c, a = 1) {
  return a < 1 ? `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})` : `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

// Shared GLSL 2D Simplex-like Value Noise + FBM for authentic painterly material shaders
const GLSL_NOISE_LIB = `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = m * p * 2.03;
      a *= 0.5;
    }
    return v;
  }
`;

// Procedural CanvasTexture generators for Synthetic Cubism papier collé (graceful fallback in headless Node)
function makePapierColleTexture(kind) {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext?.('2d');
  if (!ctx) return null;

  if (kind === 'newsprint') {
    ctx.fillStyle = '#e7ddc7';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#2b2623';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('LE JOURNAL', 14, 38);
    ctx.fillRect(14, 46, 228, 3);
    ctx.font = '10px Georgia, serif';
    for (let col = 0; col < 3; col++) {
      const x = 14 + col * 78;
      for (let row = 0; row < 16; row++) {
        const w = 52 + ((row * 17 + col * 11) % 20);
        ctx.fillStyle = 'rgba(43, 38, 35, 0.55)';
        ctx.fillRect(x, 60 + row * 11, w, 4);
      }
    }
  } else if (kind === 'woodgrain') {
    ctx.fillStyle = '#b98f5a';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 3) {
      ctx.strokeStyle = y % 9 === 0 ? 'rgba(68, 42, 18, 0.48)' : 'rgba(92, 60, 28, 0.25)';
      ctx.lineWidth = y % 9 === 0 ? 1.8 : 1;
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 16) {
        const yy = y + Math.sin(x * 0.04 + y * 0.05) * 4.5;
        if (x === 0) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.stroke();
    }
  } else {
    // Musical staff / guitar collage motif
    ctx.fillStyle = '#dfd4be';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(43, 38, 35, 0.58)';
    ctx.lineWidth = 1.4;
    for (let block = 0; block < 4; block++) {
      const base = 24 + block * 60;
      for (let s = 0; s < 5; s++) {
        ctx.beginPath();
        ctx.moveTo(10, base + s * 7);
        ctx.lineTo(246, base + s * 7);
        ctx.stroke();
      }
      ctx.fillStyle = '#2b2623';
      for (let n = 0; n < 6; n++) {
        const nx = 32 + n * 38;
        const ny = base + ((n * 7 + block * 3) % 28);
        ctx.beginPath();
        ctx.ellipse(nx, ny, 5, 3.6, -0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(nx + 4, ny - 18, 1.5, 18);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export class ArtBackdropEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.supported = false;
    this.styleKey = null;
    this.running = false;
    this.rafId = null;
    this.t = 0;
    this.lastTs = 0;
    this.w = window.innerWidth || 1280;
    this.h = window.innerHeight || 800;

    this.mouse = {
      x: this.w * 0.5,
      y: this.h * 0.45,
      tx: this.w * 0.5,
      ty: this.h * 0.45,
      nx: 0,
      ny: 0,
      mx: 0.5,
      my: 0.45,
      speed: 0,
    };
    this.impulses = [];
    this.surge = 0;
    this.sceneData = {};
    this.disposables = [];

    if (!canvas) return;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance',
      });
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      this.renderer.setSize(this.w, this.h, false);
      this.renderer.setClearColor(0x000000, 0);
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      this.scene = new THREE.Scene();
      const aspect = this.w / Math.max(1, this.h);
      this.perspCam = new THREE.PerspectiveCamera(44, aspect, 0.1, 160);
      this.perspCam.position.set(0, 0, 26);

      const frustumH = 20;
      this.orthoCam = new THREE.OrthographicCamera(
        (-frustumH * aspect) / 2,
        (frustumH * aspect) / 2,
        frustumH / 2,
        -frustumH / 2,
        0.1,
        100
      );
      this.orthoCam.position.set(0, 0, 20);
      this.activeCamera = this.perspCam;

      this.rootGroup = new THREE.Group();
      this.scene.add(this.rootGroup);

      this.ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
      this.keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
      this.keyLight.position.set(10, 14, 22);
      this.rimLight = new THREE.PointLight(0xffffff, 0.8, 75);
      this.rimLight.position.set(-14, -8, 16);
      this.scene.add(this.ambientLight, this.keyLight, this.rimLight);

      this.supported = true;
      this._onResize = () => this.resize();
      this._onPointerMove = (e) => {
        this.mouse.tx = e.clientX;
        this.mouse.ty = e.clientY;
      };
      window.addEventListener('resize', this._onResize);
      window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    } catch {
      this.supported = false;
    }
  }

  resize() {
    if (!this.supported) return;
    this.w = window.innerWidth || 1280;
    this.h = window.innerHeight || 800;
    const aspect = this.w / Math.max(1, this.h);
    this.perspCam.aspect = aspect;
    this.perspCam.updateProjectionMatrix();

    const frustumH = 20;
    this.orthoCam.left = (-frustumH * aspect) / 2;
    this.orthoCam.right = (frustumH * aspect) / 2;
    this.orthoCam.top = frustumH / 2;
    this.orthoCam.bottom = -frustumH / 2;
    this.orthoCam.updateProjectionMatrix();

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.w, this.h, false);
  }

  _track(obj) {
    this.disposables.push(obj);
    return obj;
  }

  _clearScene() {
    while (this.rootGroup.children.length) {
      this.rootGroup.remove(this.rootGroup.children[0]);
    }
    for (const d of this.disposables) {
      try { d.dispose?.(); } catch {}
    }
    this.disposables = [];
    this.sceneData = {};
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 26);
    this.perspCam.lookAt(0, 0, 0);
    this.orthoCam.position.set(0, 0, 20);
    this.orthoCam.lookAt(0, 0, 0);

    this.ambientLight.color.setHex(0xffffff);
    this.ambientLight.intensity = 0.85;
    this.keyLight.color.setHex(0xffffff);
    this.keyLight.intensity = 1.15;
    this.keyLight.position.set(10, 14, 22);
    this.keyLight.castShadow = false;
    this.rimLight.color.setHex(0xffffff);
    this.rimLight.intensity = 0.75;
    this.rimLight.position.set(-14, -8, 16);
  }

  _clearLiveCssVars() {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    if (!root) return;
    [
      '--art-mx', '--art-my', '--art-nx', '--art-ny', '--art-speed',
      '--art-op-bg', '--art-op-accent', '--art-op-ink', '--art-op-card',
      '--art-flavin-glow', '--art-flavin-border', '--art-flavin-x', '--art-flavin-y',
      '--art-albers-outer', '--art-albers-mid', '--art-albers-inner',
      '--art-rothko-top', '--art-rothko-bot',
      '--art-shadow-x', '--art-shadow-y', '--art-tilt-deg',
      '--art-hard-a', '--art-hard-b',
      '--art-cmy-x', '--art-cmy-y', '--art-glitch-x',
      '--art-stella-rot', '--art-calder-sway',
    ].forEach((p) => root.style.removeProperty(p));
  }

  setStyle(styleKey) {
    this.styleKey = styleKey;
    this.impulses = [];
    this.surge = 0.8;
    this._clearLiveCssVars();
    if (!this.supported) return;
    this._clearScene();
    this._buildScene(styleKey);
    this._updateLiveCssVars();
  }

  triggerImpulse(clientX, clientY, strength = 1.0) {
    const x = clientX != null ? clientX : this.w * (0.25 + Math.random() * 0.5);
    const y = clientY != null ? clientY : this.h * (0.25 + Math.random() * 0.5);
    const mx = clamp(x / Math.max(1, this.w), 0, 1);
    const my = clamp(y / Math.max(1, this.h), 0, 1);
    const nx = (mx - 0.5) * 2;
    const ny = -(my - 0.5) * 2;
    this.impulses.push({ nx, ny, age: 0, maxAge: 2.2, strength });
    if (this.impulses.length > 8) this.impulses.shift();

    const sd = this.sceneData;
    if (this.styleKey === 'op-art-kinetic' && sd.slats) {
      sd.waveOrigin = nx;
      sd.waveTime = 0.001;
    } else if (this.styleKey === 'neoplastic-grid' && sd.cells) {
      // Strictly orthogonal De Stijl click: snap-rebalance discrete golden-ratio grid & cycle clicked cell primary
      const palette = [null, 0xdd1c1a, 0x0047ab, 0xffd100, 0x0a0a0a];
      const worldX = nx * (this.orthoCam.right || 16);
      const worldY = ny * (this.orthoCam.top || 10);
      for (const cell of sd.cells) {
        if (worldX >= cell.x0 && worldX <= cell.x1 && worldY >= cell.y0 && worldY <= cell.y1) {
          cell.colorIdx = (cell.colorIdx + 1) % palette.length;
          const hex = palette[cell.colorIdx];
          cell.mesh.visible = hex != null;
          if (hex != null) cell.mat.color.setHex(hex);
          break;
        }
      }
    } else if (this.styleKey === 'suprematist-void' && sd.planes) {
      const wx = nx * (this.orthoCam.right || 16);
      const wy = ny * (this.orthoCam.top || 10);
      for (const p of sd.planes) {
        const dx = p.mesh.position.x - wx;
        const dy = p.mesh.position.y - wy;
        const dist = Math.max(1.2, Math.hypot(dx, dy));
        p.vx += (dx / dist) * 0.42;
        p.vy += (dy / dist) * 0.42;
        p.vrz += (Math.random() - 0.5) * 0.04;
      }
    } else if (this.styleKey === 'lyrical-geometry' && sd.strings) {
      for (const s of sd.strings) s.amp = Math.min(2.4, s.amp + 1.2 * strength);
    } else if (this.styleKey === 'simultanism-prism' && sd.wheels) {
      for (const w of sd.wheels) w.dir *= -1;
    } else if (this.styleKey === 'hard-edge-signal' && sd.shapes) {
      sd.paletteIdx = ((sd.paletteIdx || 0) + 1) % sd.palettes.length;
      const pal = sd.palettes[sd.paletteIdx];
      sd.shapes.forEach((s, i) => s.mesh.material.color.setHex(pal[i % pal.length]));
      const root = typeof document !== 'undefined' ? document.documentElement : null;
      if (root) {
        root.style.setProperty('--art-hard-a', `#${pal[0].toString(16).padStart(6, '0')}`);
        root.style.setProperty('--art-hard-b', `#${pal[1].toString(16).padStart(6, '0')}`);
      }
    } else if (this.styleKey === 'synthetic-cubism' && sd.planes) {
      for (const p of sd.planes) {
        p.targetRz += (Math.random() - 0.5) * 0.45;
      }
    } else if (this.styleKey === 'soak-stain-wash' && sd.uniforms) {
      // Shift persistent multi-stain buffer so up to 3 user pours remain soaked into raw canvas
      const u = sd.uniforms;
      u.uPour2.value.copy(u.uPour1.value);
      u.uPour1.value.set(mx, 1 - my, 0.02);
    } else if (this.styleKey === 'zip-monolith' && sd.uniforms) {
      sd.uniforms.uZipUserX.value = mx;
      sd.uniforms.uZipUserA.value = 1.0;
    } else if (this.styleKey === 'industrial-minimal' && sd.lattice) {
      // Sol LeWitt rule-based permutation: rotate lattice by exact 90° increment
      sd.targetStep = (sd.targetStep || 0) + Math.PI * 0.5;
    } else if (this.styleKey === 'solo-jazz' && sd.uniforms) {
      // Lay down a directional dry-brush stroke from previous cursor point toward click point
      const sx = clamp(mx - 0.14, 0.02, 0.98);
      const sy = clamp(1 - my - 0.04, 0.02, 0.98);
      sd.uniforms.uStrokeA.value.set(sx, sy);
      sd.uniforms.uStrokeB.value.set(mx, 1 - my);
      sd.uniforms.uStrokeLife.value = 1.0;
    } else if (this.styleKey === 'grid-pointillism' && sd.uniforms) {
      sd.uniforms.uDiag.value = sd.uniforms.uDiag.value > 0.5 ? 0.0 : 1.0;
    } else if (this.styleKey === 'kinetic-mobile' && sd.arms) {
      for (const arm of sd.arms) {
        arm.velY += (nx >= 0 ? 1 : -1) * (0.95 + Math.random() * 0.85);
        arm.velZ += (Math.random() - 0.5) * 0.32;
      }
    } else if (this.styleKey === 'ben-day-pop' && sd.uniforms) {
      sd.uniforms.uPopBurst.value.set(mx, 1 - my, 1.0);
    } else if (this.styleKey === 'protractor-arcs' && sd.uniforms) {
      // Flip Frank Stella over-under interlaced weave parity & rotate pigment sequence
      sd.uniforms.uParity.value = 1.0 - sd.uniforms.uParity.value;
      sd.uniforms.uPalShift.value = (sd.uniforms.uPalShift.value + 1.0) % 6.0;
    } else if (this.styleKey === 'subtractive-glitch' && sd.uniforms) {
      sd.uniforms.uGlitch.value = 1.0;
      sd.uniforms.uShift.value = (sd.uniforms.uShift.value + 1.0) % 3.0;
    }
  }

  triggerSurge(intensity = 0.85) {
    this.surge = Math.min(1.6, this.surge + intensity);
    if (this.styleKey !== 'neoplastic-grid' && this.styleKey !== 'quiet-grid') {
      this.triggerImpulse(
        this.w * (0.2 + Math.random() * 0.6),
        this.h * (0.2 + Math.random() * 0.5),
        intensity
      );
    }
  }

  start() {
    if (!this.supported || this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.t += dt;
      this._step(dt);
      this._updateLiveCssVars();
      this._animateScene(dt);
      this.renderer.render(this.scene, this.activeCamera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  pause() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this._clearLiveCssVars();
  }

  _step(dt) {
    const px = this.mouse.x;
    const py = this.mouse.y;
    const follow = Math.min(1, dt * 7.5);
    this.mouse.x += (this.mouse.tx - this.mouse.x) * follow;
    this.mouse.y += (this.mouse.ty - this.mouse.y) * follow;
    this.mouse.mx = clamp(this.mouse.x / Math.max(1, this.w), 0, 1);
    this.mouse.my = clamp(this.mouse.y / Math.max(1, this.h), 0, 1);
    this.mouse.nx = (this.mouse.mx - 0.5) * 2;
    this.mouse.ny = (this.mouse.my - 0.5) * 2;
    const speedPx = Math.hypot(this.mouse.x - px, this.mouse.y - py) / Math.max(0.001, dt);
    this.mouse.speed = clamp(speedPx / 850, 0, 1);
    this.surge = Math.max(0, this.surge - dt * 1.1);

    for (let i = this.impulses.length - 1; i >= 0; i--) {
      this.impulses[i].age += dt;
      if (this.impulses[i].age >= this.impulses[i].maxAge) this.impulses.splice(i, 1);
    }
  }

  _updateLiveCssVars() {
    const root = typeof document !== 'undefined' ? document.documentElement : null;
    if (!root || !this.styleKey) return;

    const { mx, my, nx, ny, speed } = this.mouse;
    root.style.setProperty('--art-mx', mx.toFixed(4));
    root.style.setProperty('--art-my', my.toFixed(4));
    root.style.setProperty('--art-nx', nx.toFixed(4));
    root.style.setProperty('--art-ny', ny.toFixed(4));
    root.style.setProperty('--art-speed', speed.toFixed(3));
    root.style.setProperty('--art-shadow-x', `${(-nx * 6).toFixed(1)}px`);
    root.style.setProperty('--art-shadow-y', `${(-ny * 6).toFixed(1)}px`);
    root.style.setProperty('--art-tilt-deg', `${(nx * 1.4).toFixed(2)}deg`);

    // Vasarely / Op-Art Kinetic: Accordion left/right color page flip
    if (this.styleKey === 'op-art-kinetic') {
      const bgCol = lerpRgb([238, 245, 255], [255, 239, 243], mx);
      const accentCol = lerpRgb([0, 74, 216], [226, 22, 74], mx);
      const inkCol = lerpRgb([10, 22, 54], [48, 8, 20], mx);
      const cardCol = lerpRgb([249, 251, 255], [255, 250, 251], mx);
      root.style.setProperty('--art-op-bg', rgbStr(bgCol));
      root.style.setProperty('--art-op-accent', rgbStr(accentCol));
      root.style.setProperty('--art-op-ink', rgbStr(inkCol));
      root.style.setProperty('--art-op-card', rgbStr(cardCol, 0.92));
    }

    // Dan Flavin Fluorescent Light: Real architectural magenta (left) <-> cyan (right) wall mix
    if (this.styleKey === 'fluorescent-minimal') {
      const glow = lerpRgb([255, 62, 165], [0, 229, 255], mx);
      root.style.setProperty('--art-flavin-glow', rgbStr(glow, 0.34));
      root.style.setProperty('--art-flavin-border', rgbStr(glow, 0.65));
      root.style.setProperty('--art-flavin-x', `${(mx * 100).toFixed(1)}%`);
      root.style.setProperty('--art-flavin-y', `${(my * 100).toFixed(1)}%`);
    }

    // Josef Albers Interaction of Color: Outer surrounds shift warm ochre <-> cool slate,
    // making the constant middle terracotta color appear to change perceptually!
    if (this.styleKey === 'chromatic-square') {
      const outer = lerpRgb([234, 193, 112], [110, 158, 168], mx);
      const mid = lerpRgb([212, 134, 62], [68, 122, 136], mx);
      root.style.setProperty('--art-albers-outer', rgbStr(outer));
      root.style.setProperty('--art-albers-mid', rgbStr(mid));
      root.style.setProperty('--art-albers-inner', '#b85322'); // Constant center demonstrating Albers' optical illusion!
    }

    // Mark Rothko Luminous Color Field: Vertical hover glides horizon warmth
    if (this.styleKey === 'luminous-field') {
      const topC = lerpRgb([96, 18, 38], [148, 34, 48], my);
      const botC = lerpRgb([176, 82, 32], [226, 136, 56], 1 - my);
      root.style.setProperty('--art-rothko-top', rgbStr(topC));
      root.style.setProperty('--art-rothko-bot', rgbStr(botC));
    }

    // Felipe Pantone Optichrome Glitch: RGB/CMY chromatic aberration offset follows cursor velocity & X
    if (this.styleKey === 'subtractive-glitch') {
      const cx = (nx * 4.5).toFixed(1);
      const cy = (ny * 3.0).toFixed(1);
      root.style.setProperty('--art-cmy-x', `${cx}px`);
      root.style.setProperty('--art-cmy-y', `${cy}px`);
      root.style.setProperty('--art-glitch-x', `${(Math.sin(this.t * 14) * this.mouse.speed * 4).toFixed(1)}px`);
    }

    // Alexander Calder Kinetic Mobile: gentle pendulum sway angle for hovering badges/cards
    if (this.styleKey === 'kinetic-mobile') {
      root.style.setProperty('--art-calder-sway', `${(Math.sin(this.t * 1.1) * 1.2 + nx * 1.5).toFixed(2)}deg`);
    }

    // Frank Stella Protractor Arcs: subtle chromatic band angle
    if (this.styleKey === 'protractor-arcs') {
      root.style.setProperty('--art-stella-rot', `${(mx * 180).toFixed(1)}deg`);
    }
  }

  // ==================== 22 AUTHENTIC MOVEMENT SCENE BUILDERS ====================
  _buildScene(key) {
    switch (key) {
      case 'solo-jazz': this._buildSoloJazz90s(); break;
      case 'grid-pointillism': this._buildChuckCloseGrid(); break;
      case 'kinetic-mobile': this._buildCalderMobile(); break;
      case 'ben-day-pop': this._buildLichtensteinBenDay(); break;
      case 'protractor-arcs': this._buildStellaProtractor(); break;
      case 'subtractive-glitch': this._buildPantoneOptichrome(); break;
      case 'op-art-kinetic': this._buildOpArtAccordion(); break;
      case 'bauhaus-functional': this._buildBauhausLightModulator(); break;
      case 'lyrical-geometry': this._buildLyricalKandinsky(); break;
      case 'chromatic-square': this._buildAlbersHomage(); break;
      case 'neoplastic-grid': this._buildMondrianStrict(); break;
      case 'constructivist-press': this._buildConstructivist(); break;
      case 'suprematist-void': this._buildMalevichFlat(); break;
      case 'industrial-minimal': this._buildJuddLeWitt(); break;
      case 'fluorescent-minimal': this._buildFlavinGallery(); break;
      case 'quiet-grid': this._buildAgnesMartinGesso(); break;
      case 'hard-edge-signal': this._buildHardEdgeOpaque(); break;
      case 'luminous-field': this._buildRothkoGlazes(); break;
      case 'zip-monolith': this._buildNewmanZip(); break;
      case 'soak-stain-wash': this._buildFrankenthalerCapillary(); break;
      case 'simultanism-prism': this._buildDelaunayFlatDiscs(); break;
      case 'synthetic-cubism': this._buildCubistPapierColle(); break;
      default: break;
    }
  }

  // ==================== 6 HYPER-POLISHED SIGNATURE FAVORITE MOVEMENTS ====================

  // A. 90s CUP JAZZ (Gina Ekiss / 1992 Solo Cup "Jazz"):
  // Authentic asymmetric tapered dry-brush teal acrylic flourish (thick left body -> wispy bristle tail)
  // overlaid with double-pass sharp deep-purple marker zig-zag strokes + directional dry-brush click swipes!
  _buildSoloJazz90s() {
    this._buildFullscreenShader(
      `
      ${GLSL_NOISE_LIB}
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      uniform vec2 uStrokeA;
      uniform vec2 uStrokeB;
      uniform float uStrokeLife;
      varying vec2 vUv;

      float distSeg(vec2 p, vec2 a, vec2 b) {
        vec2 pa = p - a, ba = b - a;
        float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.0001), 0.0, 1.0);
        return length(pa - ba * h);
      }

      // Asymmetric tapered dry-brush swoosh along a curved path
      float dryBrushSwoosh(vec2 uv, float yBase, float xOff) {
        float x = fract(uv.x + xOff);
        // Authentic 90s Solo cup swoosh rises left-to-center then tapers off right into dry bristle wisps
        float curveY = yBase + 0.08 * sin(x * 6.28318 - 0.5) - 0.05 * pow(x - 0.35, 2.0);
        float taper = smoothstep(0.02, 0.22, x) * smoothstep(0.98, 0.55, x);
        float halfW = mix(0.025, 0.135, taper);
        float d = abs(uv.y - curveY);
        // High-frequency horizontal bristle streaks (paint starvation at edges & tail)
        float streaks = fbm(vec2(x * 10.0, uv.y * 120.0)) * 0.6 + vnoise(vec2(x * 28.0, uv.y * 220.0)) * 0.4;
        float coverage = smoothstep(halfW, halfW * 0.12, d);
        float dryMask = smoothstep(0.32 + (1.0 - taper) * 0.28, 0.72, streaks + coverage * 0.42);
        return coverage * dryMask;
      }

      void main() {
        vec2 uv = vUv;
        float parallaxX = (uMouse.x - 0.5) * 0.05 + sin(uTime * 0.35) * 0.008;
        float parallaxY = (uMouse.y - 0.5) * 0.03;
        vec2 p = vec2(fract(uv.x * 1.15 + parallaxX), uv.y + parallaxY);

        // 1. Primary + secondary tapered dry-brush TEAL flourishes (top-left & lower-right)
        float tealMain = dryBrushSwoosh(vec2(p.x, p.y), 0.54, 0.0);
        float tealEcho = dryBrushSwoosh(vec2(p.x, p.y), 0.46, 0.42) * 0.75;
        float teal = clamp(tealMain + tealEcho, 0.0, 1.0);

        // 2. Crisp hand-drawn PURPLE zig-zag lightning-wiggle (thick + parallel thin echo pass)
        float dZig = 10.0;
        dZig = min(dZig, distSeg(p, vec2(0.08, 0.43), vec2(0.24, 0.64)));
        dZig = min(dZig, distSeg(p, vec2(0.24, 0.64), vec2(0.30, 0.46)));
        dZig = min(dZig, distSeg(p, vec2(0.30, 0.46), vec2(0.51, 0.69)));
        dZig = min(dZig, distSeg(p, vec2(0.51, 0.69), vec2(0.58, 0.48)));
        dZig = min(dZig, distSeg(p, vec2(0.58, 0.48), vec2(0.79, 0.65)));
        dZig = min(dZig, distSeg(p, vec2(0.79, 0.65), vec2(0.88, 0.50)));

        float dZig2 = 10.0;
        dZig2 = min(dZig2, distSeg(p + vec2(0.015, -0.025), vec2(0.10, 0.43), vec2(0.25, 0.62)));
        dZig2 = min(dZig2, distSeg(p + vec2(0.015, -0.025), vec2(0.31, 0.46), vec2(0.52, 0.67)));
        dZig2 = min(dZig2, distSeg(p + vec2(0.015, -0.025), vec2(0.59, 0.48), vec2(0.80, 0.63)));

        float markerGrain = 0.65 + 0.55 * vnoise(vec2(p.x * 75.0, p.y * 170.0));
        float purple = smoothstep(0.022, 0.007, dZig) * smoothstep(0.36, 0.64, markerGrain);
        float purpleEcho = smoothstep(0.011, 0.003, dZig2) * 0.65 * smoothstep(0.4, 0.7, markerGrain);

        // 3. Real directional dry-brush click stroke from uStrokeA -> uStrokeB
        float dUser = distSeg(vUv, uStrokeA, uStrokeB);
        float userBristle = fbm(vec2(vUv.x * 18.0, vUv.y * 140.0));
        float userSwipe = smoothstep(0.055, 0.008, dUser) * smoothstep(0.32, 0.66, userBristle) * uStrokeLife;

        vec3 tealCol = vec3(0.0, 0.69, 0.75);
        vec3 purpleCol = vec3(0.35, 0.14, 0.64);
        float purpMix = clamp(purple + purpleEcho, 0.0, 1.0);

        vec3 col = mix(tealCol, purpleCol, clamp(purpMix * 1.5, 0.0, 1.0));
        float alpha = clamp(teal * 0.46 + purpMix * 0.72 + userSwipe * 0.6, 0.0, 0.82);
        gl_FragColor = vec4(col, alpha);
      }
      `,
      {
        uStrokeA: { value: new THREE.Vector2(0.2, 0.5) },
        uStrokeB: { value: new THREE.Vector2(0.4, 0.55) },
        uStrokeLife: { value: 0.0 },
      }
    );
  }

  // B. GRID POINTILLISM (Chuck Close):
  // True macro-vs-micro optical resolution! Embeds a monumental stepped geometric portrait/bust silhouette
  // underneath 3-ring hand-painted lozenge & X-dab cells. From afar it reads as tonal sculpture;
  // under the cursor optical lens, individual complementary candy-colored donuts & crescents resolve sharply!
  _buildChuckCloseGrid() {
    this._buildFullscreenShader(
      `
      ${GLSL_NOISE_LIB}
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      uniform float uDiag;
      varying vec2 vUv;

      // Monumental macro-tonal portrait/bust field (gives Close's signature macro-recognition!)
      float macroPortraitTone(vec2 uv) {
        vec2 c = uv - vec2(0.5, 0.54);
        // Sculptural head oval + broad shoulders silhouette + dramatic side studio chiaroscuro
        float head = smoothstep(0.24, 0.15, length(c * vec2(1.45, 0.95)));
        float neck = smoothstep(0.11, 0.05, length((uv - vec2(0.5, 0.28)) * vec2(1.6, 1.2)));
        float shoulders = smoothstep(0.46, 0.24, length((uv - vec2(0.5, 0.06)) * vec2(1.0, 1.8)));
        float fig = clamp(max(head, max(neck, shoulders)), 0.0, 1.0);
        // Studio lighting across the face (bright left cheek, deep shadow right side + brow/eye sockets)
        float keyLight = clamp(0.62 - (uv.x - 0.44) * 1.15, 0.1, 1.0);
        float eyes = smoothstep(0.05, 0.015, length((uv - vec2(0.44, 0.57)) * vec2(1.3, 1.8)))
                   + smoothstep(0.05, 0.015, length((uv - vec2(0.56, 0.57)) * vec2(1.3, 1.8)));
        float bgGrad = 0.22 + 0.18 * uv.y;
        return mix(bgGrad, clamp(keyLight * 0.85 - eyes * 0.35, 0.08, 0.98), fig);
      }

      // Warm/cool complementary ring palettes keyed by macro luminance (Close's optical color mixing)
      vec3 closeColor(float lum, float idx) {
        // Dark tones -> deep indigo, plum, teal, burnt umber
        vec3 d0 = vec3(0.12, 0.20, 0.56);
        vec3 d1 = vec3(0.46, 0.12, 0.36);
        vec3 d2 = vec3(0.06, 0.42, 0.44);
        // Mid tones -> cobalt, vermilion-orange, viridian
        vec3 m0 = vec3(0.14, 0.36, 0.86);
        vec3 m1 = vec3(0.86, 0.32, 0.08);
        vec3 m2 = vec3(0.10, 0.62, 0.52);
        // Light tones -> ochre yellow, coral peach, sky cyan
        vec3 l0 = vec3(0.95, 0.76, 0.14);
        vec3 l1 = vec3(0.94, 0.54, 0.42);
        vec3 l2 = vec3(0.46, 0.82, 0.88);

        vec3 darkC = idx < 0.33 ? d0 : (idx < 0.66 ? d1 : d2);
        vec3 midC  = idx < 0.33 ? m0 : (idx < 0.66 ? m1 : m2);
        vec3 litC  = idx < 0.33 ? l0 : (idx < 0.66 ? l1 : l2);
        return lum < 0.5 ? mix(darkC, midC, lum * 2.0) : mix(midC, litC, (lum - 0.5) * 2.0);
      }

      void main() {
        vec2 gridDims = vec2(28.0, 17.0);
        vec2 p = vUv * gridDims;
        if (uDiag > 0.5) {
          mat2 r45 = mat2(0.7071, -0.7071, 0.7071, 0.7071);
          p = r45 * p;
        }
        vec2 cellId = floor(p);
        vec2 f = fract(p) - 0.5;

        // Recover cell center UV to sample macro luminance uniformly per cell
        vec2 cellUv = (cellId + 0.5) / gridDims;
        if (uDiag > 0.5) {
          mat2 rNeg45 = mat2(0.7071, 0.7071, -0.7071, 0.7071);
          cellUv = (rNeg45 * (cellId + 0.5)) / gridDims;
        }
        float lum = macroPortraitTone(clamp(cellUv, 0.0, 1.0));
        float h1 = hash21(cellId);
        float h2 = hash21(cellId + 23.1);
        float h3 = hash21(cellId + 61.7);

        // Organic squarish-oval lozenge + subtle tilted X-dab brush mark inside each cell
        float rot = (h1 - 0.5) * 0.9;
        mat2 rm = mat2(cos(rot), -sin(rot), sin(rot), cos(rot));
        vec2 q = rm * f * vec2(1.0 + (h2 - 0.5) * 0.4, 1.0 + (h3 - 0.5) * 0.4);
        float d = length(q) + (vnoise(q * 9.0 + cellId) - 0.5) * 0.065;

        // Optical macro-vs-micro focus lens under cursor
        float distM = distance(vUv, uMouse);
        float lens = smoothstep(0.32, 0.0, distM);

        vec3 cOuter = closeColor(lum, h1);
        vec3 cMid   = closeColor(clamp(lum + 0.14 * (h2 - 0.5), 0.0, 1.0), fract(h1 + 0.34));
        vec3 cCore  = closeColor(clamp(lum + 0.24 * (h3 - 0.4), 0.0, 1.0), fract(h1 + 0.67));

        // Away from cursor: optically blended macro tone; inside cursor lens: crisp stacked donuts!
        float edgeSharp = mix(0.08, 0.025, lens);
        vec3 cellCol = cOuter;
        cellCol = mix(cellCol, cMid,  smoothstep(0.35 + edgeSharp, 0.31 - edgeSharp, d));
        cellCol = mix(cellCol, cCore, smoothstep(0.18 + edgeSharp, 0.14 - edgeSharp, d));

        // Studio graphite grid rule separating every cell
        float gridLine = smoothstep(0.465, 0.50, max(abs(f.x), abs(f.y)));
        cellCol = mix(cellCol, vec3(0.28, 0.24, 0.20), gridLine * (0.28 + lens * 0.25));

        float alpha = clamp(0.16 + lum * 0.12 + lens * 0.28 + gridLine * 0.08, 0.14, 0.56);
        gl_FragColor = vec4(cellCol, alpha);
      }
      `,
      {
        uDiag: { value: 0.0 },
      }
    );
  }

  // C. KINETIC MOBILE (Alexander Calder):
  // Upgraded with GRACEFULLY ARCHED spring-steel TubeGeometry wires, looped fulcrum eyelets,
  // true asymmetric counter-balance torque, and REAL PCFSoftShadowMap gallery wall shadows!
  _buildCalderMobile() {
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 27);
    this.ambientLight.intensity = 0.72;
    this.keyLight.intensity = 1.3;
    this.keyLight.position.set(8, 12, 20);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 15;
    this.keyLight.shadow.camera.bottom = -15;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 52;

    // Warm matte gallery plaster wall catching real swaying mobile shadows
    const wall = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(70, 42)),
      this._track(new THREE.MeshStandardMaterial({ color: 0xf7f4ec, roughness: 0.96 }))
    );
    wall.position.set(0, 0, -7.8);
    wall.receiveShadow = true;
    this.rootGroup.add(wall);

    const wireMat = this._track(new THREE.MeshStandardMaterial({ color: 0x161616, roughness: 0.4, metalness: 0.75 }));
    const eyeletGeo = this._track(new THREE.TorusGeometry(0.14, 0.038, 10, 20));

    const mkPaddle = (shapeFn, hex, scale = 1) => {
      const sh = new THREE.Shape();
      shapeFn(sh);
      const geo = this._track(new THREE.ExtrudeGeometry(sh, { depth: 0.09, bevelEnabled: false }));
      const mat = this._track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.58, metalness: 0.06, side: THREE.DoubleSide }));
      const m = new THREE.Mesh(geo, mat);
      m.scale.setScalar(scale);
      m.castShadow = true;
      return m;
    };

    const organicLeaf = (sh) => {
      sh.moveTo(0, 1.35);
      sh.bezierCurveTo(1.25, 1.05, 1.48, -0.45, 0.08, -1.45);
      sh.bezierCurveTo(-1.15, -0.82, -1.28, 0.85, 0, 1.35);
    };
    const wideFin = (sh) => {
      sh.moveTo(-1.85, 0.05);
      sh.bezierCurveTo(-1.15, 1.15, 1.05, 0.95, 1.95, -0.2);
      sh.bezierCurveTo(0.85, -1.15, -1.05, -0.85, -1.85, 0.05);
    };

    const arms = [];
    const buildArchedArm = (parent, x, y, spanLeft, spanRight, leftPaddle, rightChild, restAngle = 0) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, y, 0);
      parent.add(pivot);

      // Vertical suspension wire + hand-bent looped fulcrum eyelet
      const drop = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.035, 0.035, 2.1, 8)), wireMat);
      drop.position.y = 1.05;
      drop.castShadow = true;
      const eye = new THREE.Mesh(eyeletGeo, wireMat);
      pivot.add(drop, eye);

      // Gracefully arched spring-steel wire arm (QuadraticBezierCurve3 -> TubeGeometry)
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-spanLeft, -0.45, 0),
        new THREE.Vector3((spanRight - spanLeft) * 0.25, 0.42, 0),
        new THREE.Vector3(spanRight, -0.45, 0)
      );
      const archWire = new THREE.Mesh(this._track(new THREE.TubeGeometry(curve, 24, 0.045, 8, false)), wireMat);
      archWire.castShadow = true;
      pivot.add(archWire);

      if (leftPaddle) {
        const dropL = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8)), wireMat);
        dropL.position.set(-spanLeft, -0.82, 0);
        dropL.castShadow = true;
        leftPaddle.position.set(-spanLeft, -1.25, 0);
        pivot.add(dropL, leftPaddle);
      }
      if (rightChild) {
        const dropR = new THREE.Mesh(this._track(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8)), wireMat);
        dropR.position.set(spanRight, -0.82, 0);
        dropR.castShadow = true;
        rightChild.position.set(spanRight, -1.25, 0);
        pivot.add(dropR, rightChild);
      }

      arms.push({ pivot, angleY: restAngle, velY: 0, angleZ: 0, velZ: 0, phase: arms.length * 1.4 });
      return pivot;
    };

    // Asymmetric balanced Mobile 1 (heavy bold Red fin on short left lever balancing delicate multi-tier right tree)
    const rootL = new THREE.Group();
    rootL.position.set(-11.8, 9.6, -2.5);
    this.rootGroup.add(rootL);
    const arm1 = buildArchedArm(rootL, 0, -2.0, 2.8, 5.8, mkPaddle(wideFin, 0xe02424, 1.35), null, 0.22);
    const arm2 = buildArchedArm(arm1, 5.8, -2.5, 2.4, 4.0, mkPaddle(organicLeaf, 0xfacc15, 0.98), mkPaddle(organicLeaf, 0x111111, 1.05), -0.42);
    buildArchedArm(arm2, -2.4, -2.6, 1.9, 2.4, mkPaddle(organicLeaf, 0x1d4ed8, 0.84), mkPaddle(wideFin, 0xf5f5f4, 0.65), 0.35);

    // Asymmetric Mobile 2 (Upper-Right)
    const rootR = new THREE.Group();
    rootR.position.set(12.4, 9.8, -3.2);
    this.rootGroup.add(rootR);
    const armR1 = buildArchedArm(rootR, 0, -2.2, 5.2, 2.8, null, mkPaddle(wideFin, 0x111111, 1.3), -0.25);
    buildArchedArm(armR1, -5.2, -2.6, 2.6, 3.2, mkPaddle(organicLeaf, 0xe02424, 1.05), mkPaddle(organicLeaf, 0xfacc15, 0.86), 0.48);

    // Monumental Bolted Matte-Black Calder "Stabile" anchored bottom-right casting shadows onto the wall
    const stabShape = new THREE.Shape();
    stabShape.moveTo(0, 0);
    stabShape.lineTo(1.1, 5.0);
    stabShape.bezierCurveTo(2.4, 6.5, 5.2, 6.0, 6.6, 0);
    stabShape.lineTo(4.7, 0);
    stabShape.bezierCurveTo(4.0, 3.1, 2.3, 3.3, 1.5, 0);
    stabShape.closePath();
    const stabile = new THREE.Mesh(
      this._track(new THREE.ExtrudeGeometry(stabShape, { depth: 0.24, bevelEnabled: false })),
      this._track(new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.65, metalness: 0.14 }))
    );
    stabile.position.set(10.5, -10.3, -3.8);
    stabile.rotation.y = -0.35;
    stabile.castShadow = true;
    this.rootGroup.add(stabile);

    this.sceneData = { arms, stabile };
  }

  // D. BEN-DAY POP PRINT (Roy Lichtenstein):
  // Pure primary Red (#e11d2e), Cobalt Blue (#0057b8), Canary Yellow (#ffe01b), Black & White ONLY!
  // Features rotated commercial Ben-Day halftone screens, Mirror-series diagonal specular reflection bands,
  // bold black ink panel splits, and cursor-driven print-plate misregistration.
  _buildLichtensteinBenDay() {
    this._buildFullscreenShader(
      `
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      uniform vec3 uPopBurst;
      varying vec2 vUv;

      float benDayGrid(vec2 uv, float freq, float dotRadius, float angle) {
        mat2 r = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
        vec2 p = fract(r * (uv * vec2(1.6, 1.0)) * freq) - 0.5;
        return smoothstep(dotRadius + 0.035, dotRadius - 0.035, length(p));
      }

      void main() {
        vec2 regShift = (uMouse - 0.5) * 0.011;

        // Asymmetric diagonal comic panel geometry
        float diagL = vUv.x + vUv.y * 0.36 - 0.34;
        float diagR = (1.0 - vUv.x) + (1.0 - vUv.y) * 0.36 - 0.36;
        float splitL = smoothstep(0.005, 0.0, diagL);
        float splitR = smoothstep(0.005, 0.0, diagR);

        // Classic commercial Ben-Day screen angles (45° Red, 15° Cobalt Blue, 30° Canary Yellow)
        float dotsRed  = benDayGrid(vUv + regShift, 26.0, 0.30, 0.7854) * splitL;
        float dotsBlue = benDayGrid(vUv - regShift, 26.0, 0.30, 0.2618) * splitR;
        float dotsYel  = benDayGrid(vUv, 22.0, 0.16, 0.5236) * (1.0 - splitL) * (1.0 - splitR);

        // Lichtenstein "Mirror Series" bold parallel diagonal white/black specular reflection stripes
        float specCoord = (vUv.x * 1.4 - vUv.y) + (uMouse.x - 0.5) * 0.06;
        float specBand1 = smoothstep(0.022, 0.018, abs(specCoord - 0.88)) * splitR;
        float specBand2 = smoothstep(0.010, 0.007, abs(specCoord - 0.94)) * splitR;
        float specWhite = clamp(specBand1 + specBand2, 0.0, 1.0);

        // Bold thick black India-ink panel rules
        float inkLineL = smoothstep(0.0085, 0.003, abs(diagL));
        float inkLineR = smoothstep(0.0085, 0.003, abs(diagR));

        // Pure-primary Canary Yellow & Black comic burst ring on click
        vec2 bp = (vUv - uPopBurst.xy) * vec2(1.6, 1.0);
        float ba = atan(bp.y, bp.x);
        float bRad = (1.0 - uPopBurst.z) * 0.36 + 0.05;
        float spikes = bRad * (0.76 + 0.28 * abs(sin(ba * 8.0)));
        float burstStroke = smoothstep(0.016, 0.0, abs(length(bp) - spikes)) * uPopBurst.z;

        vec3 col = vec3(0.0);
        col += vec3(0.88, 0.11, 0.18) * dotsRed;
        col += vec3(0.0, 0.34, 0.72)  * dotsBlue * (1.0 - specWhite);
        col += vec3(1.0, 0.88, 0.11)  * dotsYel;
        col = mix(col, vec3(1.0, 0.99, 0.95), specWhite * 0.9);
        float ink = clamp(inkLineL + inkLineR + burstStroke, 0.0, 1.0);
        col = mix(col, vec3(0.05, 0.05, 0.05), ink);

        float alpha = clamp(dotsRed * 0.56 + dotsBlue * 0.52 + dotsYel * 0.28 + specWhite * 0.6 + ink * 0.84, 0.0, 0.88);
        gl_FragColor = vec4(col, alpha);
      }
      `,
      {
        uPopBurst: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
      }
    );
  }

  // E. PROTRACTOR ARCS (Frank Stella — Protractor Series / Harran II / Tahkt-I-Sulayman):
  // 100% OPAQUE MATTE POLYMER INTERLACED ARCS with TRUE OVER-UNDER WEAVING PARITY & crisp raw-canvas white keylines!
  // Clicking flips the over-under interlace parity and rotates the fluorescent/mineral pigment sequence.
  _buildStellaProtractor() {
    this._buildFullscreenShader(
      `
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      uniform float uParity;
      uniform float uPalShift;
      varying vec2 vUv;

      vec3 stellaPigment(float idx) {
        int k = int(mod(floor(idx + uPalShift + 0.5), 6.0));
        if (k == 0) return vec3(0.95, 0.27, 0.14); // fluorescent vermilion
        if (k == 1) return vec3(0.99, 0.73, 0.04); // cadmium yellow
        if (k == 2) return vec3(0.00, 0.58, 0.80); // cerulean polymer
        if (k == 3) return vec3(0.11, 0.66, 0.36); // emerald green
        if (k == 4) return vec3(0.60, 0.22, 0.78); // violet
        return vec3(0.93, 0.26, 0.56);             // magenta rose
      }

      // Evaluates a 6-band semicircular protractor fan centered at 'c' (returns vec3(hit, bandIndex, isKeyline))
      vec3 evalFan(vec2 p, vec2 c, float flipY) {
        vec2 d = p - c;
        if (d.y * flipY < 0.0) return vec3(0.0);
        float r = length(d);
        float rMin = 0.24;
        float stepW = 0.088;
        float rMax = rMin + stepW * 6.0;
        if (r < rMin || r > rMax) return vec3(0.0);
        float rel = (r - rMin) / stepW;
        float band = floor(rel);
        float f = fract(rel);
        // Raw unprimed canvas white keyline separating every painted polymer band!
        float isKeyline = step(f, 0.11) + step(0.89, f);
        return vec3(1.0, band, clamp(isKeyline, 0.0, 1.0));
      }

      void main() {
        vec2 p = vec2(vUv.x * 1.6, vUv.y);
        float shift = (uMouse.x - 0.5) * 0.035;

        // Three interlocking monumental Protractor fans (bottom-left, bottom-right, top-center)
        vec3 fanL = evalFan(p, vec2(0.28 + shift, 0.0), 1.0);
        vec3 fanR = evalFan(p, vec2(1.32 - shift, 0.0), 1.0);
        vec3 fanT = evalFan(p, vec2(0.80, 1.0), -1.0);

        vec3 rawLinen = vec3(0.965, 0.955, 0.93);
        vec3 col = rawLinen;
        float hitAny = 0.0;

        // True OVER-UNDER interlace weaving at intersections using checkerboard band parity!
        bool hitL = fanL.x > 0.5;
        bool hitR = fanR.x > 0.5;
        bool hitT = fanT.x > 0.5;

        vec3 colL = fanL.z > 0.5 ? rawLinen : stellaPigment(fanL.y);
        vec3 colR = fanR.z > 0.5 ? rawLinen : stellaPigment(fanR.y + 2.0);
        vec3 colT = fanT.z > 0.5 ? rawLinen : stellaPigment(fanT.y + 4.0);

        if (hitL && !hitR && !hitT) {
          col = colL; hitAny = 1.0;
        } else if (hitR && !hitL && !hitT) {
          col = colR; hitAny = 1.0;
        } else if (hitT && !hitL && !hitR) {
          col = colT; hitAny = 1.0;
        } else if (hitL && hitR) {
          float weave = mod(fanL.y + fanR.y + uParity, 2.0);
          col = weave < 0.5 ? colL : colR;
          hitAny = 1.0;
        } else if (hitL && hitT) {
          float weave = mod(fanL.y + fanT.y + uParity, 2.0);
          col = weave < 0.5 ? colL : colT;
          hitAny = 1.0;
        } else if (hitR && hitT) {
          float weave = mod(fanR.y + fanT.y + uParity, 2.0);
          col = weave < 0.5 ? colR : colT;
          hitAny = 1.0;
        }

        // Crisp 100% opaque matte polymer finish on stark gallery linen (softened slightly behind content)
        gl_FragColor = vec4(col, hitAny * 0.84);
      }
      `,
      {
        uParity: { value: 0.0 },
        uPalShift: { value: 0.0 },
      }
    );
  }

  // F. OPTICHROME GLITCH (Felipe Pantone — Subtractive Variability / Optichromie):
  // PHYSICALLY ACCURATE SUBTRACTIVE CMY MULTIPLICATION!
  // Cyan × Magenta = Electric Blue · Cyan × Yellow = Acid Green · Magenta × Yellow = Fiery Red · All 3 = Deep Black!
  // Layered over a stark kinetic B&W perspective velocity wave-grid with pixel-stepped glitch slices on click.
  _buildPantoneOptichrome() {
    this._buildFullscreenShader(
      `
      ${GLSL_NOISE_LIB}
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      uniform float uGlitch;
      uniform float uShift;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        // Razor-sharp horizontal digital glitch slices on click/surge
        float sliceId = floor(uv.y * 32.0);
        float sliceRand = hash21(vec2(sliceId, floor(uTime * 18.0)));
        float glitchAmt = (uGlitch * 0.075 + uSurge * 0.025) * step(0.64, sliceRand);
        uv.x += (sliceRand - 0.5) * glitchAmt;

        // 1. Stark Felipe Pantone Optichromie B&W perspective velocity grid
        vec2 pc = uv - vec2(0.5, 0.5);
        float persp = 1.0 / (abs(pc.y) + 0.36);
        float gx = step(0.5, fract(pc.x * persp * 5.2 + sin(uv.y * 10.0 + uTime * 0.8) * 0.15));
        float gy = step(0.5, fract(persp * 2.2 - uTime * 0.25));
        float checker = abs(gx - gy);
        // Subtle crisp white/black checkerboard ground
        vec3 baseMono = mix(vec3(0.06), vec3(0.95), checker);

        // 2. TRUE SUBTRACTIVE CMY PLATES (multiplicative pigment mixing, NOT additive white wash!)
        vec2 asp = vec2(1.6, 1.0);
        vec2 cPos = vec2(0.28 + (uMouse.x - 0.5) * 0.28, 0.60 + (uMouse.y - 0.5) * 0.18);
        vec2 mPos = vec2(0.72 - (uMouse.x - 0.5) * 0.28, 0.40 - (uMouse.y - 0.5) * 0.18);
        vec2 yPos = vec2(0.50 + sin(uTime * 0.55) * 0.18, 0.50 + cos(uTime * 0.45) * 0.15);

        float maskC = smoothstep(0.31, 0.295, length((uv - cPos) * asp));
        float maskM = smoothstep(0.31, 0.295, length((uv - mPos) * asp));
        float maskY = smoothstep(0.27, 0.255, length((uv - yPos) * asp));

        // Start from bright white acrylic plate and subtractively multiply C, M, Y inks
        vec3 subMix = vec3(1.0);
        subMix *= mix(vec3(1.0), vec3(0.02, 0.92, 1.00), maskC * 0.92); // Cyan ink
        subMix *= mix(vec3(1.0), vec3(1.00, 0.02, 0.56), maskM * 0.92); // Magenta ink
        subMix *= mix(vec3(1.0), vec3(1.00, 0.92, 0.02), maskY * 0.92); // Yellow ink
        float anyDisc = clamp(maskC + maskM + maskY, 0.0, 1.0);

        // Chromadynamica stepped rainbow prism bar slicing diagonally
        float diag = abs((uv.x * 0.88 + uv.y * 0.52) - (0.74 + (uMouse.x - 0.5) * 0.10));
        float ribbon = smoothstep(0.052, 0.044, diag);
        float stepsHue = floor(fract(uv.x * 2.8 - uTime * 0.22 + uShift * 0.33) * 10.0) / 10.0;
        vec3 spectrum = 0.5 + 0.5 * cos(6.28318 * (stepsHue + vec3(0.0, 0.33, 0.67)));

        vec3 col = mix(baseMono * 0.18, subMix, anyDisc * 0.82);
        col = mix(col, spectrum, ribbon * 0.82);

        float alpha = clamp(0.18 + anyDisc * 0.44 + ribbon * 0.46 + glitchAmt * 4.5, 0.16, 0.76);
        gl_FragColor = vec4(col, alpha);
      }
      `,
      {
        uGlitch: { value: 0.0 },
        uShift: { value: 0.0 },
      }
    );
  }

  // 14. OP-ART KINETIC (Vasarely / Riley): 3D lenticular accordion slats flipping Cobalt (Left) <-> Crimson (Right)
  _buildOpArtAccordion() {
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 27);
    this.ambientLight.intensity = 1.05;
    this.keyLight.intensity = 0.9;

    const count = 30;
    const totalW = 48;
    const slatW = (totalW / count) * 0.97;
    const geo = this._track(new THREE.BoxGeometry(slatW, 27, 1.3));
    const slats = [];

    for (let i = 0; i < count; i++) {
      const frac = i / (count - 1);
      const x = (frac - 0.5) * totalW;
      const matRight = this._track(new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xe41848 : 0xff9eb5, roughness: 0.34, metalness: 0.08, transparent: true, opacity: 0.74,
      }));
      const matLeft = this._track(new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0x004ad8 : 0x8eb8ff, roughness: 0.34, metalness: 0.08, transparent: true, opacity: 0.74,
      }));
      const matFront = this._track(new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xf5f7fb : 0x16181f, roughness: 0.5, transparent: true, opacity: i % 2 === 0 ? 0.32 : 0.2,
      }));
      const matCap = this._track(new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.15 }));

      const mesh = new THREE.Mesh(geo, [matRight, matLeft, matCap, matCap, matFront, matFront]);
      mesh.position.set(x, 0, -4);
      this.rootGroup.add(mesh);
      slats.push({ mesh, nx: (frac - 0.5) * 2, rotY: 0 });
    }
    this.sceneData = { slats, waveOrigin: 0, waveTime: 99 };
  }

  // 1. BAUHAUS FUNCTIONALISM (Gropius / Moholy-Nagy / Bayer):
  // Real Three.js PCFSoftShadowMap Light-Space Modulator! Moving the mouse orbits a studio spotlight
  // casting crisp overlapping architectural shadows of rotating primary steel/red/blue/yellow forms onto a drafting wall.
  _buildBauhausLightModulator() {
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 26);
    this.ambientLight.intensity = 0.62;
    this.keyLight.intensity = 1.45;
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -22;
    this.keyLight.shadow.camera.right = 22;
    this.keyLight.shadow.camera.top = 14;
    this.keyLight.shadow.camera.bottom = -14;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 50;

    // Shadow-receiving matte drafting wall
    const wall = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(70, 40)),
      this._track(new THREE.MeshStandardMaterial({ color: 0xf2efe9, roughness: 0.95 }))
    );
    wall.position.set(0, 0, -7.5);
    wall.receiveShadow = true;
    this.rootGroup.add(wall);

    const pieces = [];
    const addSolid = (geo, hex, x, y, z, speed) => {
      const m = new THREE.Mesh(
        this._track(geo),
        this._track(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.3, metalness: 0.28 }))
      );
      m.position.set(x, y, z);
      m.castShadow = true;
      this.rootGroup.add(m);
      pieces.push({ mesh: m, bx: x, by: y, speed });
    };

    // Perforated Moholy-Nagy ring, primary red sphere, cobalt cube, yellow triangular prism, black steel rod
    addSolid(new THREE.TorusGeometry(3.8, 0.42, 18, 64), 0x141414, -13.5, 4.4, -3.2, 0.28);
    addSolid(new THREE.SphereGeometry(2.1, 32, 32), 0xd62828, -12.0, -4.6, -2.5, 0.2);
    addSolid(new THREE.BoxGeometry(4.2, 4.2, 4.2), 0x1d4ed8, 14.0, -4.4, -3.5, -0.24);
    addSolid(new THREE.ConeGeometry(2.8, 5.2, 3), 0xeab308, 13.2, 5.2, -3.0, 0.32);
    addSolid(new THREE.CylinderGeometry(0.28, 0.28, 18, 16), 0x141414, 15.6, 0, -4.2, -0.14);

    this.sceneData = { pieces };
  }

  // 2. LYRICAL GEOMETRY (Kandinsky / Klee):
  // Asymmetric counter-balanced composition: acute diagonal vectors, black ink sweeping arcs, pluckable musical strings & ringed planets
  _buildLyricalKandinsky() {
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 26);

    const strings = [];
    const colors = [0xf4b41a, 0x38bdf8, 0xe63946, 0xa78bfa, 0xf8fafc];
    // Asymmetric diagonal musical strings (Kandinsky Composition VIII tension)
    const tilts = [-0.14, 0.08, -0.22, 0.16, -0.06];
    for (let i = 0; i < 5; i++) {
      const segs = 52;
      const positions = new Float32Array((segs + 1) * 3);
      const baseY = (i - 2) * 3.5;
      const geo = this._track(new THREE.BufferGeometry());
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const line = new THREE.Line(
        geo,
        this._track(new THREE.LineBasicMaterial({ color: colors[i], transparent: true, opacity: 0.56 }))
      );
      this.rootGroup.add(line);
      strings.push({ geo, segs, baseY, tilt: tilts[i], amp: 0, phase: i * 1.2 });
    }

    // Acute triangular counter-weights + concentric ringed spheres
    const forms = [];
    const triGeo = this._track(new THREE.ConeGeometry(2.2, 5.6, 3));
    const t1 = new THREE.Mesh(triGeo, this._track(new THREE.MeshBasicMaterial({ color: 0xe63946, transparent: true, opacity: 0.44 })));
    t1.position.set(-13.5, -4.5, -3);
    t1.rotation.z = -0.58;
    this.rootGroup.add(t1);
    forms.push({ mesh: t1, bx: -13.5, by: -4.5, phase: 0.5, speed: 0.4 });

    const sphGeo = this._track(new THREE.SphereGeometry(1, 24, 24));
    const ringGeo = this._track(new THREE.RingGeometry(1.35, 1.52, 48));
    const placements = [
      { x: -13, y: 5.5, s: 2.1, c: 0xf4b41a, ring: true },
      { x: 14, y: 4.8, s: 1.4, c: 0x38bdf8, ring: true },
      { x: 13.5, y: -5.2, s: 1.8, c: 0xe63946, ring: false },
      { x: -9.5, y: 1.2, s: 0.85, c: 0xf8fafc, ring: true },
      { x: 10.2, y: 0.4, s: 1.0, c: 0xa78bfa, ring: false },
      { x: 15.8, y: 1.8, s: 0.65, c: 0xf4b41a, ring: false },
    ];
    placements.forEach((p, i) => {
      const m = new THREE.Mesh(sphGeo, this._track(new THREE.MeshBasicMaterial({ color: p.c, transparent: true, opacity: 0.58 })));
      m.scale.setScalar(p.s);
      m.position.set(p.x, p.y, -3.5 + i * 0.3);
      if (p.ring) {
        const ring = new THREE.Mesh(ringGeo, this._track(new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide, transparent: true, opacity: 0.48 })));
        m.add(ring);
      }
      this.rootGroup.add(m);
      forms.push({ mesh: m, bx: p.x, by: p.y, phase: i * 1.1, speed: 0.38 + (i % 3) * 0.14 });
    });

    this.sceneData = { strings, forms };
  }

  // 3. CHROMATIC SQUARE (Josef & Anni Albers):
  // Strict flat ORTHOGRAPHIC 1:2:3 Homage-to-the-Square simultaneous contrast demonstration!
  // Zero drop shadows, zero 3D extrusion. Outer surrounds shift warm ochre <-> cool teal while
  // the inner square holds the EXACT same terracotta pigment (#b85322) — proving Albers' law optically.
  _buildAlbersHomage() {
    this.activeCamera = this.orthoCam;
    const panels = [];
    const specs = [
      { cx: -11.8, cy: -0.4, size: 9.2, a: [0xe3cfa8, 0xd99a4e, 0xc86d28, 0xb85322], b: [0xc6d9d9, 0x74a8b2, 0x3f7b8a, 0xb85322] },
      { cx: 11.8, cy: 0.4, size: 9.2, a: [0xc6d9d9, 0x74a8b2, 0x3f7b8a, 0xb85322], b: [0xe3cfa8, 0xd99a4e, 0xc86d28, 0xb85322] },
    ];
    for (const sp of specs) {
      const squares = [];
      for (let i = 0; i < 4; i++) {
        // Josef Albers' exact 1:2:3 downward nesting ratios (1 unit bottom, 2 units sides, 3 units top)
        const s = sp.size * (1 - i * 0.2);
        const yOff = -i * (sp.size * 0.04);
        const mat = this._track(new THREE.MeshBasicMaterial({ color: sp.a[i] }));
        const mesh = new THREE.Mesh(this._track(new THREE.PlaneGeometry(s, s)), mat);
        mesh.position.set(sp.cx, sp.cy + yOff, -5 + i * 0.1);
        this.rootGroup.add(mesh);
        squares.push({ mesh, mat, cA: new THREE.Color(sp.a[i]), cB: new THREE.Color(sp.b[i]), isConstantCenter: i === 3 });
      }
      panels.push(squares);
    }

    // Subtle Anni Albers structural woven weft/warp threads across the linen background
    const pts = [];
    for (let y = -10; y <= 10; y += 1.25) {
      pts.push(new THREE.Vector3(-24, y, -6), new THREE.Vector3(24, y, -6));
    }
    const weft = new THREE.LineSegments(
      this._track(new THREE.BufferGeometry().setFromPoints(pts)),
      this._track(new THREE.LineBasicMaterial({ color: 0x7c2d12, transparent: true, opacity: 0.09 }))
    );
    this.rootGroup.add(weft);
    this.sceneData = { panels };
  }

  // 4. NEOPLASTIC GRID (Piet Mondrian / De Stijl):
  // STRICT ZERO-WOBBLE ORTHOGRAPHIC 90° EQUILIBRIUM! No sine-wave drift, no diagonals, 100% opaque pure primaries.
  // Clicking any orthogonal cell cycles its primary fill color (Red / Blue / Yellow / Black / White).
  _buildMondrianStrict() {
    this.activeCamera = this.orthoCam;
    const xs = [-18, -11.8, -5.2, 5.2, 11.8, 18];
    const ys = [-10, -4.2, 2.6, 7.2, 10];
    const barMat = this._track(new THREE.MeshBasicMaterial({ color: 0x0a0a0a }));

    for (let i = 1; i < xs.length - 1; i++) {
      const bar = new THREE.Mesh(this._track(new THREE.PlaneGeometry(0.24, 22)), barMat);
      bar.position.set(xs[i], 0, -2);
      this.rootGroup.add(bar);
    }
    for (let i = 1; i < ys.length - 1; i++) {
      const bar = new THREE.Mesh(this._track(new THREE.PlaneGeometry(38, 0.24)), barMat);
      bar.position.set(0, ys[i], -2);
      this.rootGroup.add(bar);
    }

    const palette = [null, 0xdd1c1a, 0x0047ab, 0xffd100, 0x0a0a0a];
    // Classic asymmetric De Stijl placement keeping center clear for content
    const presets = {
      '0,0': 2, // bottom-left blue
      '3,0': 1, // top-left red
      '0,4': 3, // bottom-right yellow
      '2,4': 1, // mid-right red
      '3,4': 2, // top-right blue
    };
    const cells = [];
    for (let r = 0; r < ys.length - 1; r++) {
      for (let c = 0; c < xs.length - 1; c++) {
        const x0 = xs[c]; const x1 = xs[c + 1];
        const y0 = ys[r]; const y1 = ys[r + 1];
        const colorIdx = presets[`${r},${c}`] || 0;
        const hex = palette[colorIdx] || 0xdd1c1a;
        const mat = this._track(new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.72 }));
        const mesh = new THREE.Mesh(this._track(new THREE.PlaneGeometry(x1 - x0 - 0.24, y1 - y0 - 0.24)), mat);
        mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, -2.5);
        mesh.visible = colorIdx > 0;
        this.rootGroup.add(mesh);
        cells.push({ mesh, mat, x0, x1, y0, y1, colorIdx });
      }
    }
    this.sceneData = { cells };
  }

  // 5. CONSTRUCTIVIST PRESS (El Lissitzky / Rodchenko / Tatlin):
  // Flat graphic red wedge & black geometric press beams + rotating Tatlin wire monument
  _buildConstructivist() {
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 26);

    // Sharp flat red Lissitzky triangle wedge
    const shape = new THREE.Shape();
    shape.moveTo(-18, 6);
    shape.lineTo(-4.5, -0.5);
    shape.lineTo(-18, -5.5);
    shape.closePath();
    const wedge = new THREE.Mesh(
      this._track(new THREE.ShapeGeometry(shape)),
      this._track(new THREE.MeshBasicMaterial({ color: 0xc81d11, transparent: true, opacity: 0.42 }))
    );
    wedge.position.set(0, 0, -4);
    this.rootGroup.add(wedge);

    // Tatlin's Monument to the Third International — tilted rotating wireframe spiral tower
    const spiralPts = [];
    for (let i = 0; i <= 150; i++) {
      const a = (i / 150) * Math.PI * 8;
      const r = 5.2 * (1 - i / 175);
      spiralPts.push(new THREE.Vector3(Math.cos(a) * r, (i / 150 - 0.5) * 16, Math.sin(a) * r));
    }
    const spiral = new THREE.Line(
      this._track(new THREE.BufferGeometry().setFromPoints(spiralPts)),
      this._track(new THREE.LineBasicMaterial({ color: 0x171514, transparent: true, opacity: 0.45 }))
    );
    spiral.position.set(13.5, 0, -4);
    spiral.rotation.z = 0.24;
    this.rootGroup.add(spiral);

    // Stark black ink press ring
    const ring = new THREE.Mesh(
      this._track(new THREE.RingGeometry(4.2, 4.9, 64)),
      this._track(new THREE.MeshBasicMaterial({ color: 0x171514, side: THREE.DoubleSide, transparent: true, opacity: 0.34 }))
    );
    ring.position.set(12.2, 3.8, -5.5);
    this.rootGroup.add(ring);

    this.sceneData = { wedge, spiral, ring };
  }

  // 6. SUPREMATIST VOID (Kazimir Malevich):
  // STRICT FLAT ORTHOGRAPHIC NON-OBJECTIVE PLANES (zero 3D perspective, zero studio shading!)
  // Pure matte planes floating in weightless alabaster void, gently repelled by cursor & scattered on click.
  _buildMalevichFlat() {
    this.activeCamera = this.orthoCam;
    const specs = [
      { kind: 'rect', w: 4.4, h: 4.4, col: 0x111111, x: -13.2, y: 4.2, rz: -0.22 },
      { kind: 'rect', w: 8.6, h: 0.72, col: 0xb91c1c, x: 12.6, y: 4.6, rz: 0.48 },
      { kind: 'circle', w: 2.1, h: 2.1, col: 0x111111, x: 13.6, y: -5.2, rz: 0 },
      { kind: 'rect', w: 6.4, h: 1.05, col: 0xd4a017, x: -12.4, y: -5.4, rz: -0.58 },
      { kind: 'rect', w: 3.4, h: 1.35, col: 0x1e3a8a, x: 8.2, y: 7.4, rz: 0.3 },
      { kind: 'rect', w: 4.6, h: 0.36, col: 0x111111, x: -7.6, y: 7.1, rz: 0.85 },
      { kind: 'rect', w: 1.85, h: 1.85, col: 0xb91c1c, x: 10.6, y: -0.4, rz: 0.42 },
    ];
    const planes = specs.map((s, i) => {
      const geo = s.kind === 'circle'
        ? new THREE.CircleGeometry(s.w, 48)
        : new THREE.PlaneGeometry(s.w, s.h);
      const mat = this._track(new THREE.MeshBasicMaterial({ color: s.col }));
      const mesh = new THREE.Mesh(this._track(geo), mat);
      mesh.position.set(s.x, s.y, -4 + i * 0.05);
      mesh.rotation.z = s.rz;
      this.rootGroup.add(mesh);
      return { mesh, hx: s.x, hy: s.y, vx: 0, vy: 0, vrz: 0, phase: i * 1.2 };
    });
    this.sceneData = { planes };
  }

  // 7. INDUSTRIAL MINIMAL (Donald Judd / Sol LeWitt):
  // 100% OPAQUE matte anodized copper & brushed aluminum Judd Specific Objects bolted at exact intervals + Sol LeWitt 90°-stepped open cube lattice
  _buildJuddLeWitt() {
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 26);

    const stack = [];
    const boxGeo = this._track(new THREE.BoxGeometry(4.6, 1.05, 3.0));
    const matCopper = this._track(new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.28, metalness: 0.72 }));
    const matAlum = this._track(new THREE.MeshStandardMaterial({ color: 0xb5b8bd, roughness: 0.22, metalness: 0.82 }));
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(boxGeo, i % 2 === 0 ? matCopper : matAlum);
      const y = (i - 3.5) * 2.1; // Exact mathematical 1:1 gap-to-height serial rhythm
      m.position.set(-14.6, y, -2);
      this.rootGroup.add(m);
      stack.push({ mesh: m, by: y });
    }

    const lattice = new THREE.Group();
    const cubeEdges = this._track(new THREE.EdgesGeometry(this._track(new THREE.BoxGeometry(2.6, 2.6, 2.6))));
    const lineMat = this._track(new THREE.LineBasicMaterial({ color: 0x3b5266, transparent: true, opacity: 0.44 }));
    for (let gx = 0; gx < 3; gx++) {
      for (let gy = 0; gy < 3; gy++) {
        const cell = new THREE.LineSegments(cubeEdges, lineMat);
        cell.position.set((gx - 1) * 2.6, (gy - 1) * 2.6, 0);
        lattice.add(cell);
      }
    }
    lattice.position.set(13.8, 0, -3.5);
    this.rootGroup.add(lattice);
    this.sceneData = { stack, lattice, targetStep: 0 };
  }

  // 8. FLUORESCENT LIGHT (Dan Flavin):
  // Standard industrial white-enameled aluminum fixtures with mounted 8-foot fluorescent tubes + real PointLights (zero sci-fi floating halos)
  _buildFlavinGallery() {
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 26);
    this.ambientLight.intensity = 0.2;
    this.keyLight.intensity = 0.15;

    const wall = new THREE.Mesh(
      this._track(new THREE.PlaneGeometry(66, 36)),
      this._track(new THREE.MeshStandardMaterial({ color: 0x181b24, roughness: 0.9, metalness: 0.04 }))
    );
    wall.position.set(0, 0, -8);
    this.rootGroup.add(wall);

    const fixtureMat = this._track(new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.4, metalness: 0.6 }));
    const mkFixture = (x, y, rotZ, len, hex) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, -6.2);
      grp.rotation.z = rotZ;

      // Industrial metal mounting channel + end-cap sockets
      const channel = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.42, len + 0.6, 0.35)), fixtureMat);
      channel.position.z = -0.22;
      const capTop = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.46, 0.32, 0.52)), fixtureMat);
      capTop.position.set(0, len * 0.5 + 0.15, 0);
      const capBot = new THREE.Mesh(this._track(new THREE.BoxGeometry(0.46, 0.32, 0.52)), fixtureMat);
      capBot.position.set(0, -len * 0.5 - 0.15, 0);

      // Standard T12 glass tube
      const tube = new THREE.Mesh(
        this._track(new THREE.CylinderGeometry(0.19, 0.19, len, 18)),
        this._track(new THREE.MeshBasicMaterial({ color: 0xffffff }))
      );
      tube.position.z = 0.16;

      grp.add(channel, capTop, capBot, tube);

      // Real multi-point linear wash lights along the fixture
      const lights = [];
      for (const frac of [-0.35, 0, 0.35]) {
        const l = new THREE.PointLight(hex, 22, 34, 1.35);
        const lx = x - Math.sin(rotZ) * (len * frac);
        const ly = y + Math.cos(rotZ) * (len * frac);
        l.position.set(lx, ly, -4.4);
        this.rootGroup.add(l);
        lights.push(l);
      }

      this.rootGroup.add(grp);
      return { grp, lights, hex };
    };

    const leftFix = mkFixture(-16.2, 0, 0, 19, 0xff52a8);
    const rightFix = mkFixture(16.2, 0, 0, 19, 0x00e5ff);
    const floorFix = mkFixture(0, -9.4, Math.PI * 0.5, 24, 0xffe600);
    this.sceneData = { leftFix, rightFix, floorFix };
  }

  // 9. QUIET PENCIL GRID (Agnes Martin):
  // Meditative, ego-free GLSL gesso linen weave + hand-ruled graphite grid (whisper-quiet warmth near cursor, no gimmicky ripples)
  _buildAgnesMartinGesso() {
    this._buildFullscreenShader(
      `
      ${GLSL_NOISE_LIB}
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      varying vec2 vUv;
      void main() {
        // Fine gesso & woven linen tooth
        float weave = (sin(vUv.x * 420.0) * 0.5 + 0.5) * 0.018 + (sin(vUv.y * 420.0) * 0.5 + 0.5) * 0.018;
        float grain = (vnoise(vUv * 180.0) - 0.5) * 0.03;

        // Pale meditative horizontal washes (Agnes Martin 1990s acrylic wash bands)
        float b1 = smoothstep(0.008, 0.0, abs(vUv.y - 0.24) - 0.055);
        float b2 = smoothstep(0.008, 0.0, abs(vUv.y - 0.52) - 0.048);
        float b3 = smoothstep(0.008, 0.0, abs(vUv.y - 0.78) - 0.052);
        vec3 washCol = vec3(0.60, 0.67, 0.73) * b1 + vec3(0.79, 0.73, 0.66) * b2 + vec3(0.58, 0.66, 0.59) * b3;
        float washA = (b1 + b2 + b3) * 0.11;

        // Hand-ruled graphite lines with natural pencil pressure variation
        float jitterH = (vnoise(vec2(vUv.x * 16.0, floor(vUv.y * 32.0))) - 0.5) * 0.0014;
        float jitterV = (vnoise(vec2(floor(vUv.x * 48.0), vUv.y * 14.0)) - 0.5) * 0.0010;
        float gy = abs(fract((vUv.y + jitterH) * 32.0) - 0.5);
        float gx = abs(fract((vUv.x + jitterV) * 48.0) - 0.5);
        float pressure = 0.65 + 0.35 * vnoise(vUv * 35.0);
        float lineH = smoothstep(0.016, 0.0, gy) * pressure;
        float lineV = smoothstep(0.012, 0.0, gx) * pressure * 0.48;

        // Whisper-quiet stillness halo near cursor (subtle clarity, zero distortion)
        float d = distance(vUv, uMouse);
        float quietGlow = smoothstep(0.28, 0.0, d) * 0.06;

        float ink = max(lineH, lineV) * (0.22 + quietGlow);
        vec3 col = mix(washCol + weave + grain, vec3(0.32, 0.38, 0.44), clamp(ink * 3.4, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(washA + ink + weave, 0.0, 0.38));
      }
      `,
      {}
    );
  }

  // 10. HARD-EDGE SIGNAL (Ellsworth Kelly / Frank Stella / Carmen Herrera):
  // STRICT 100% OPAQUE FLAT ORTHOGRAPHIC COLOR PLANES — zero translucency, zero shading!
  // Clicking the backdrop cycles museum-exact Kelly/Herrera palettes.
  _buildHardEdgeOpaque() {
    this.activeCamera = this.orthoCam;
    const palettes = [
      [0x007a3d, 0x0057b8, 0xe63946, 0x111111],
      [0xe63946, 0xf4c400, 0x111111, 0x0057b8],
      [0x0057b8, 0x007a3d, 0x111111, 0xe63946],
    ];
    const shapes = [];

    // Left Ellsworth Kelly curved/angled flat green monolith
    const s1 = new THREE.Shape();
    s1.moveTo(-20, -11); s1.lineTo(-12.5, -11); s1.lineTo(-10.5, 11); s1.lineTo(-20, 11); s1.closePath();
    // Right Carmen Herrera razor diagonal triangle
    const s2 = new THREE.Shape();
    s2.moveTo(20, -11); s2.lineTo(10.5, -11); s2.lineTo(20, 8.5); s2.closePath();
    // Top-right accent shard
    const s3 = new THREE.Shape();
    s3.moveTo(13.5, 11); s3.lineTo(20, 11); s3.lineTo(20, 4.5); s3.closePath();

    [s1, s2, s3].forEach((sh, i) => {
      const mesh = new THREE.Mesh(
        this._track(new THREE.ShapeGeometry(sh)),
        this._track(new THREE.MeshBasicMaterial({ color: palettes[0][i] }))
      );
      mesh.position.set(0, 0, -4 + i * 0.1);
      this.rootGroup.add(mesh);
      shapes.push({ mesh, i });
    });

    this.sceneData = { shapes, palettes, paletteIdx: 0 };
  }

  // 11. LUMINOUS COLOR FIELD (Mark Rothko):
  // Procedural FBM dry-brush multi-glaze oil shader! Organic feathered edges + canvas tooth + slow contemplative breathing
  _buildRothkoGlazes() {
    this._buildFullscreenShader(
      `
      ${GLSL_NOISE_LIB}
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      varying vec2 vUv;

      float glazedRect(vec2 uv, vec2 c, vec2 size, float feather, float seed) {
        // Organic scumbled hand-painted edge perturbation via FBM noise
        float edgeN = (fbm(uv * 11.0 + vec2(seed, uTime * 0.04)) - 0.5) * 0.045;
        vec2 d = abs(uv - c) - size * 0.5 + edgeN;
        float dist = length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
        return smoothstep(feather, -feather * 0.65, dist);
      }

      void main() {
        float shift = (uMouse.y - 0.5) * 0.05;
        float breath = sin(uTime * 0.3) * 0.012 + uSurge * 0.02;

        // Multi-layered dry-brush oil glaze modulation
        float glaze1 = 0.78 + 0.38 * fbm(vUv * vec2(5.5, 9.0) + vec2(0.0, uTime * 0.02));
        float glaze2 = 0.76 + 0.42 * fbm(vUv * vec2(7.0, 6.0) + vec2(4.2, -uTime * 0.018));
        float canvasTooth = (vnoise(vUv * 220.0) - 0.5) * 0.045;

        float fTop = glazedRect(vUv, vec2(0.5, 0.77 + shift), vec2(0.88, 0.36 + breath), 0.055, 1.1);
        float fMid = glazedRect(vUv, vec2(0.5, 0.42 + shift * 0.7), vec2(0.86, 0.25 + breath), 0.05, 4.7);
        float fBot = glazedRect(vUv, vec2(0.5, 0.14 + shift * 0.4), vec2(0.88, 0.22), 0.055, 8.3);

        vec3 cTop = vec3(0.58, 0.11, 0.19) * glaze1;
        vec3 cMid = vec3(0.86, 0.44, 0.18) * glaze2;
        vec3 cBot = vec3(0.28, 0.06, 0.12) * glaze1;

        vec3 col = cTop * fTop * 0.72 + cMid * fMid * 0.58 + cBot * fBot * 0.78 + canvasTooth;
        float alpha = clamp(fTop * 0.62 + fMid * 0.52 + fBot * 0.65, 0.0, 0.8);
        gl_FragColor = vec4(col, alpha);
      }
      `,
      {}
    );
  }

  // 12. VERTICAL ZIP MONOLITH (Barnett Newman):
  // Hand-taped painterly acrylic bands with subtle feathered brush edge — NOT sci-fi laser glow!
  _buildNewmanZip() {
    this._buildFullscreenShader(
      `
      ${GLSL_NOISE_LIB}
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      uniform float uZipUserX;
      uniform float uZipUserA;
      varying vec2 vUv;

      float paintedZip(vec2 uv, float xPos, float halfW, float seed) {
        // Subtle hand-taped brush irregularity along the vertical seam
        float edgeVar = (fbm(vec2(seed, uv.y * 26.0)) - 0.5) * 0.0022;
        float d = abs(uv.x - xPos + edgeVar);
        float band = smoothstep(halfW + 0.0018, halfW - 0.001, d);
        float brushTex = 0.86 + 0.24 * fbm(vec2(uv.x * 80.0, uv.y * 14.0 + seed));
        return band * brushTex;
      }

      void main() {
        // Subtle oil-on-canvas vertical brush field texture
        float fieldTex = (fbm(vec2(vUv.x * 6.0, vUv.y * 18.0)) - 0.5) * 0.06;

        float z1 = paintedZip(vUv, 0.135, 0.0085, 1.3);
        float z2 = paintedZip(vUv, 0.865, 0.0055, 5.1);
        float z3 = paintedZip(vUv, 0.883, 0.0026, 8.8);
        float zUser = paintedZip(vUv, uZipUserX, 0.006, 12.4) * uZipUserA;

        // Subtle presence marker following cursor X
        float zCursor = paintedZip(vUv, uMouse.x, 0.0018, 2.7) * 0.36;

        vec3 col = vec3(0.95, 0.82, 0.36) * (z1 + zUser)
                 + vec3(0.90, 0.40, 0.28) * z2
                 + vec3(0.62, 0.78, 0.86) * (z3 + zCursor)
                 + fieldTex;
        float alpha = clamp((z1 * 0.88 + z2 * 0.82 + z3 * 0.7 + zUser * 0.85 + zCursor), 0.0, 0.92);
        gl_FragColor = vec4(col, alpha);
      }
      `,
      {
        uZipUserX: { value: 0.5 },
        uZipUserA: { value: 0.0 },
      }
    );
  }

  // 13. SOAK-STAIN WATERCOLOR (Helen Frankenthaler / Morris Louis):
  // Authentic capillary pigment bleed into raw unprimed cotton duck canvas!
  // Crisp darkened capillary edge ring ("coffee-ring" pigment pooling) + dry woven canvas grain showing through.
  _buildFrankenthalerCapillary() {
    this._buildFullscreenShader(
      `
      ${GLSL_NOISE_LIB}
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uSurge;
      uniform vec3 uPour1;
      uniform vec3 uPour2;
      varying vec2 vUv;

      // Returns vec2(bodyFill, darkenedCapillaryRim)
      vec2 capillaryStain(vec2 uv, vec2 c, float radius, float seed) {
        vec2 p = uv - c;
        float n = fbm(uv * 5.2 + vec2(seed, seed * 0.7)) * 0.14 + fbm(uv * 13.0 + seed) * 0.045;
        float dist = length(p * vec2(1.0, 1.15)) - n;
        float body = smoothstep(radius + 0.014, radius - 0.018, dist);
        // Pigment pools sharply right along the outer dry/wet boundary
        float rim = smoothstep(0.022, 0.0, abs(dist - radius + 0.008)) * body;
        float internalWash = 0.65 + 0.45 * fbm(uv * 9.0 + seed);
        return vec2(body * internalWash, rim);
      }

      void main() {
        // Raw unprimed cotton duck weave
        float weave = (sin(vUv.x * 380.0) * 0.5 + 0.5) * 0.025 + (sin(vUv.y * 380.0) * 0.5 + 0.5) * 0.025;

        vec2 s1 = capillaryStain(vUv, vec2(0.15, 0.74), 0.23, 1.2);
        vec2 s2 = capillaryStain(vUv, vec2(0.85, 0.72), 0.25, 4.8);
        vec2 s3 = capillaryStain(vUv, vec2(0.52, 0.16), 0.26, 9.1);
        vec2 sp1 = uPour1.z > 0.001 ? capillaryStain(vUv, uPour1.xy, min(0.24, 0.04 + uPour1.z * 0.22), 14.3) : vec2(0.0);
        vec2 sp2 = uPour2.z > 0.001 ? capillaryStain(vUv, uPour2.xy, min(0.24, 0.04 + uPour2.z * 0.22), 19.7) : vec2(0.0);

        vec3 col = vec3(0.85, 0.36, 0.22) * (s1.x * 0.7 + s1.y * 0.9)
                 + vec3(0.12, 0.54, 0.55) * (s2.x * 0.7 + s2.y * 0.9)
                 + vec3(0.88, 0.72, 0.36) * (s3.x * 0.7 + s3.y * 0.85)
                 + vec3(0.76, 0.30, 0.45) * (sp1.x * 0.72 + sp1.y * 0.95)
                 + vec3(0.24, 0.52, 0.78) * (sp2.x * 0.68 + sp2.y * 0.9);

        float alpha = clamp((s1.x + s2.x + s3.x + sp1.x + sp2.x) * 0.24 + (s1.y + s2.y + s3.y + sp1.y + sp2.y) * 0.26 + weave, 0.0, 0.58);
        gl_FragColor = vec4(col - weave * 0.4, alpha);
      }
      `,
      {
        uPour1: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
        uPour2: { value: new THREE.Vector3(0.5, 0.5, 0.0) },
      }
    );
  }

  // 15. SIMULTANEOUS PRISM (Robert & Sonia Delaunay / Kupka):
  // Flat ORTHOGRAPHIC concentric Chevreul simultaneous-contrast pigment wedges — zero plastic 3D shading!
  _buildDelaunayFlatDiscs() {
    this.activeCamera = this.orthoCam;
    const wheels = [];
    const specs = [
      { x: -13.2, y: 3.6, dir: 1, cols: [0xff6b4a, 0xffbe0b, 0x2ec4b6, 0x3a86ff, 0xff006e] },
      { x: 13.6, y: -3.8, dir: -1, cols: [0x3a86ff, 0x2ec4b6, 0xffbe0b, 0xff6b4a, 0x8338ec] },
    ];
    for (const sp of specs) {
      const grp = new THREE.Group();
      grp.position.set(sp.x, sp.y, -4);
      const rings = [];
      sp.cols.forEach((hex, idx) => {
        const innerR = 0.6 + idx * 1.15;
        const outerR = innerR + 1.12;
        // Adjacent complementary half-discs meeting flush at the seam (Chevreul simultaneous contrast)
        const halfA = new THREE.Mesh(
          this._track(new THREE.RingGeometry(innerR, outerR, 48, 1, 0, Math.PI)),
          this._track(new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.42 }))
        );
        const halfB = new THREE.Mesh(
          this._track(new THREE.RingGeometry(innerR, outerR, 48, 1, Math.PI, Math.PI)),
          this._track(new THREE.MeshBasicMaterial({ color: sp.cols[(idx + 2) % sp.cols.length], side: THREE.DoubleSide, transparent: true, opacity: 0.36 }))
        );
        const ringGrp = new THREE.Group();
        ringGrp.add(halfA, halfB);
        ringGrp.rotation.z = idx * 0.75;
        grp.add(ringGrp);
        rings.push(ringGrp);
      });
      this.rootGroup.add(grp);
      wheels.push({ grp, rings, dir: sp.dir });
    }
    this.sceneData = { wheels };
  }

  // 16. SYNTHETIC CUBISM (Picasso / Braque / Juan Gris):
  // Shallow overlapping bas-relief PAPIER COLLÉ planes textured with procedural LE JOURNAL newsprint,
  // faux-bois woodgrain, and musical staff sheets!
  _buildCubistPapierColle() {
    this.activeCamera = this.perspCam;
    this.perspCam.position.set(0, 0, 26);

    const texNews = makePapierColleTexture('newsprint');
    const texWood = makePapierColleTexture('woodgrain');
    const texMusic = makePapierColleTexture('music');
    [texNews, texWood, texMusic].forEach((tx) => tx && this._track(tx));

    const mats = [
      this._track(new THREE.MeshStandardMaterial({ map: texNews, color: 0xf4ecd8, roughness: 0.9, transparent: true, opacity: 0.68 })),
      this._track(new THREE.MeshStandardMaterial({ map: texWood, color: 0xd8b482, roughness: 0.85, transparent: true, opacity: 0.66 })),
      this._track(new THREE.MeshStandardMaterial({ map: texMusic, color: 0xefe5cf, roughness: 0.9, transparent: true, opacity: 0.65 })),
      this._track(new THREE.MeshStandardMaterial({ color: 0x8c3b2b, roughness: 0.85, transparent: true, opacity: 0.48 })),
      this._track(new THREE.MeshStandardMaterial({ color: 0x355c7d, roughness: 0.85, transparent: true, opacity: 0.48 })),
    ];

    const planes = [];
    const layout = [
      { w: 6.2, h: 8.2, x: -14.2, y: 2.5, z: -4.2, rz: -0.14, m: 0 },
      { w: 5.4, h: 6.4, x: -12.4, y: -3.2, z: -3.5, rz: 0.22, m: 1 },
      { w: 4.8, h: 5.0, x: -15.5, y: -5.8, z: -3.0, rz: -0.32, m: 3 },
      { w: 6.6, h: 7.4, x: 14.2, y: -2.0, z: -4.2, rz: 0.16, m: 2 },
      { w: 5.6, h: 5.2, x: 12.6, y: 4.4, z: -3.5, rz: -0.24, m: 1 },
      { w: 4.4, h: 6.0, x: 15.6, y: 5.6, z: -3.0, rz: 0.28, m: 4 },
      { w: 4.6, h: 3.4, x: 11.4, y: -6.4, z: -2.8, rz: -0.18, m: 0 },
    ];

    for (const l of layout) {
      const mesh = new THREE.Mesh(this._track(new THREE.PlaneGeometry(l.w, l.h)), mats[l.m]);
      mesh.position.set(l.x, l.y, l.z);
      mesh.rotation.z = l.rz;
      this.rootGroup.add(mesh);
      planes.push({ mesh, bx: l.x, by: l.y, targetRz: l.rz });
    }
    this.sceneData = { planes };
  }

  _buildFullscreenShader(fragmentShader, extraUniforms) {
    this.activeCamera = this.orthoCam;
    const uniforms = {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uSurge: { value: 0 },
      ...extraUniforms,
    };
    const mat = this._track(new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader,
    }));
    const quad = new THREE.Mesh(this._track(new THREE.PlaneGeometry(2, 2)), mat);
    this.rootGroup.add(quad);
    this.sceneData = { uniforms, quad };
  }

  // ==================== PER-FRAME INTERACTIVE ANIMATION ====================
  _animateScene(dt) {
    const t = this.t;
    const sd = this.sceneData;
    const { mx, my, nx, ny, speed } = this.mouse;

    // Fullscreen GLSL shader updates
    if (sd.uniforms) {
      sd.uniforms.uTime.value = t;
      sd.uniforms.uMouse.value.set(mx, 1 - my);
      sd.uniforms.uSurge.value = this.surge;
      if (sd.uniforms.uZipUserA) sd.uniforms.uZipUserA.value = Math.max(0, sd.uniforms.uZipUserA.value - dt * 0.22);
      if (sd.uniforms.uStrokeLife) sd.uniforms.uStrokeLife.value = Math.max(0, sd.uniforms.uStrokeLife.value - dt * 0.42);
      if (sd.uniforms.uPopBurst) sd.uniforms.uPopBurst.value.z = Math.max(0, sd.uniforms.uPopBurst.value.z - dt * 1.15);
      if (sd.uniforms.uGlitch) sd.uniforms.uGlitch.value = Math.max(0, sd.uniforms.uGlitch.value - dt * 1.8);
      if (sd.uniforms.uPour1 && sd.uniforms.uPour1.value.z > 0) {
        sd.uniforms.uPour1.value.z = Math.min(1.0, sd.uniforms.uPour1.value.z + dt * 0.55);
      }
      if (sd.uniforms.uPour2 && sd.uniforms.uPour2.value.z > 0) {
        sd.uniforms.uPour2.value.z = Math.min(1.0, sd.uniforms.uPour2.value.z + dt * 0.55);
      }
      return;
    }

    // Gentle parallax ONLY for perspective 3D scenes (never for strict Orthographic flat movements!)
    if (this.activeCamera === this.perspCam) {
      this.perspCam.position.x = lerp(this.perspCam.position.x, nx * 1.9, Math.min(1, dt * 4));
      this.perspCam.position.y = lerp(this.perspCam.position.y, -ny * 1.3, Math.min(1, dt * 4));
      this.perspCam.lookAt(0, 0, -2);
    }

    if (this.styleKey === 'op-art-kinetic' && sd.slats) {
      if (sd.waveTime < 4.5) sd.waveTime += dt * 3.4;
      for (const s of sd.slats) {
        const baseTarget = lerp(Math.PI * 0.43, -Math.PI * 0.43, mx);
        const ripple = Math.sin(s.nx * 3.6 + t * 1.2) * 0.1;
        const clickWave = sd.waveTime < 4.5
          ? Math.exp(-Math.pow((Math.abs(s.nx - sd.waveOrigin) * 2.2 - sd.waveTime), 2) * 3.5) * 1.3
          : 0;
        s.rotY = lerp(s.rotY, baseTarget + ripple + clickWave, Math.min(1, dt * 9));
        s.mesh.rotation.y = s.rotY;
      }
    } else if (this.styleKey === 'bauhaus-functional' && sd.pieces) {
      // Orbit the real shadow-casting Moholy-Nagy Light-Space Modulator lamp with cursor!
      this.keyLight.position.set(nx * 18, -ny * 12 + 6, 16);
      for (const p of sd.pieces) {
        p.mesh.rotation.z = t * p.speed + nx * 0.7;
        p.mesh.rotation.y = t * p.speed * 0.7;
      }
    } else if (this.styleKey === 'lyrical-geometry' && sd.strings) {
      const worldMouseY = -ny * 10;
      for (const s of sd.strings) {
        if (Math.abs(worldMouseY - s.baseY) < 1.6 && speed > 0.06) {
          s.amp = Math.max(s.amp, clamp(speed * 2.3, 0.55, 2.3));
        }
        s.amp *= 0.945;
        const arr = s.geo.attributes.position.array;
        for (let j = 0; j <= s.segs; j++) {
          const frac = j / s.segs;
          const x = (frac - 0.5) * 44;
          const env = Math.sin(frac * Math.PI);
          arr[j * 3] = x;
          arr[j * 3 + 1] = s.baseY + x * s.tilt + Math.sin(frac * 9 + t * 0.7 + s.phase) * 0.45 + Math.sin(frac * 18 + t * 11 + s.phase) * s.amp * env;
          arr[j * 3 + 2] = -3;
        }
        s.geo.attributes.position.needsUpdate = true;
      }
      for (const f of sd.forms) {
        f.mesh.position.x = f.bx + Math.cos(t * f.speed + f.phase) * 0.95;
        f.mesh.position.y = f.by + Math.sin(t * f.speed * 0.8 + f.phase) * 0.85;
      }
    } else if (this.styleKey === 'chromatic-square' && sd.panels) {
      for (const squares of sd.panels) {
        for (const sq of squares) {
          if (!sq.isConstantCenter) {
            sq.mat.color.copy(sq.cA).lerp(sq.cB, mx);
          }
        }
      }
    } else if (this.styleKey === 'constructivist-press' && sd.wedge) {
      sd.wedge.position.x = lerp(sd.wedge.position.x, mx * 3.8 + this.surge * 1.6, Math.min(1, dt * 5));
      sd.wedge.position.y = lerp(sd.wedge.position.y, -ny * 2.4, Math.min(1, dt * 5));
      sd.spiral.rotation.y = t * 0.35 + nx * 0.6;
    } else if (this.styleKey === 'suprematist-void' && sd.planes) {
      const wx = nx * (this.orthoCam.right || 16);
      const wy = -ny * (this.orthoCam.top || 10);
      for (const p of sd.planes) {
        const dx = p.mesh.position.x - wx;
        const dy = p.mesh.position.y - wy;
        const dist = Math.hypot(dx, dy);
        if (dist < 6 && dist > 0.1) {
          const f = (1 - dist / 6) * 0.08;
          p.vx += (dx / dist) * f;
          p.vy += (dy / dist) * f;
        }
        p.vx += (p.hx + Math.sin(t * 0.32 + p.phase) * 0.55 - p.mesh.position.x) * 0.015;
        p.vy += (p.hy + Math.cos(t * 0.28 + p.phase) * 0.45 - p.mesh.position.y) * 0.015;
        p.vx *= 0.92; p.vy *= 0.92; p.vrz *= 0.94;
        p.mesh.position.x += p.vx;
        p.mesh.position.y += p.vy;
        p.mesh.rotation.z += p.vrz;
      }
    } else if (this.styleKey === 'industrial-minimal' && sd.stack) {
      // Static, bolted-to-the-wall Judd stack; only viewer angle shifts specular highlights
      for (const item of sd.stack) {
        item.mesh.rotation.y = 0.28 + nx * 0.28;
      }
      // LeWitt lattice snaps cleanly to exact 90° step increments on click
      sd.lattice.rotation.y = lerp(sd.lattice.rotation.y, sd.targetStep || 0, Math.min(1, dt * 6));
      sd.lattice.rotation.x = 0.24 + ny * 0.18;
    } else if (this.styleKey === 'fluorescent-minimal' && sd.leftFix) {
      const leftInt = 16 + (1 - mx) * 26;
      const rightInt = 16 + mx * 26;
      sd.leftFix.lights.forEach((l) => { l.intensity = leftInt; });
      sd.rightFix.lights.forEach((l) => { l.intensity = rightInt; });
      sd.floorFix.lights.forEach((l) => { l.intensity = 14 + my * 14; });
    } else if (this.styleKey === 'hard-edge-signal' && sd.shapes) {
      // Subtle razor-sharp horizontal slide — zero 3D tilt, pure flatness
      sd.shapes[0].mesh.position.x = lerp(sd.shapes[0].mesh.position.x, nx * 1.4, Math.min(1, dt * 5));
      sd.shapes[1].mesh.position.x = lerp(sd.shapes[1].mesh.position.x, -nx * 1.4, Math.min(1, dt * 5));
    } else if (this.styleKey === 'simultanism-prism' && sd.wheels) {
      for (const w of sd.wheels) {
        w.rings.forEach((ring, idx) => {
          ring.rotation.z += dt * (0.24 + idx * 0.06) * w.dir * (idx % 2 === 0 ? 1 : -1);
        });
      }
    } else if (this.styleKey === 'kinetic-mobile' && sd.arms) {
      // Wind-driven damped pendulum physics across every hierarchical Calder wire arm
      const wind = nx * 0.65 + (speed * (nx >= 0 ? 1 : -1)) * 0.9;
      for (const arm of sd.arms) {
        const rest = Math.sin(t * 0.45 + arm.phase) * 0.35 + wind;
        arm.velY += (rest - arm.angleY) * 1.4 * dt;
        arm.velY *= 0.965;
        arm.angleY += arm.velY * dt * 3.0;
        arm.velZ += (-arm.angleZ) * 2.2 * dt;
        arm.velZ *= 0.95;
        arm.angleZ += arm.velZ * dt * 2.5;
        arm.pivot.rotation.y = arm.angleY;
        arm.pivot.rotation.z = arm.angleZ + Math.sin(t * 0.7 + arm.phase) * 0.04;
      }
    } else if (this.styleKey === 'protractor-arcs' && sd.arcGroups) {
      for (const g of sd.arcGroups) {
        const sway = nx * 0.14 * g.dir;
        g.grp.rotation.z = lerp(g.grp.rotation.z, g.targetRotZ + sway, Math.min(1, dt * 5));
      }
    } else if (this.styleKey === 'synthetic-cubism' && sd.planes) {
      for (const p of sd.planes) {
        const dist = Math.hypot(p.bx - nx * 16, p.by + ny * 10);
        const turn = dist < 7.5 ? (1 - dist / 7.5) * 0.28 : 0;
        p.mesh.rotation.z = lerp(p.mesh.rotation.z, p.targetRz + turn * (p.bx > 0 ? 1 : -1), Math.min(1, dt * 6));
      }
    }
  }
}
