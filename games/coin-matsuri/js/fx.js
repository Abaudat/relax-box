// Coin Matsuri — soft additive sparkle particles (fireworks, gate sparkles, tower bursts).
import * as THREE from 'three';

const N = 1400;
const COLS = ['#ffe39a', '#ffb3c4', '#a6f0d6', '#a9d8ff', '#d6c4ff', '#fff3d6'].map(c => new THREE.Color(c));

export class Sparkles {
  constructor(scene) {
    this.pos = new Float32Array(N * 3); this.vel = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3); this.alpha = new Float32Array(N); this.size = new Float32Array(N);
    this.life = new Float32Array(N); this.max = new Float32Array(N); this.drag = new Float32Array(N); this.grav = new Float32Array(N);
    this.head = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } },
      vertexShader: `attribute float alpha; attribute float size; attribute vec3 color; varying float vA; varying vec3 vC; uniform float uScale;
        void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_PointSize = size * uScale / -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying float vA; varying vec3 vC;
        void main(){ vec2 p = gl_PointCoord - 0.5; float d = length(p); float a = smoothstep(0.5, 0.0, d); a = a * a * vA; if (a < 0.01) discard; gl_FragColor = vec4(vC * (1.0 + a), a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geo, this.mat); this.points.frustumCulled = false;
    scene.add(this.points);
    this.geo = geo;
  }

  emit(x, y, z, vx, vy, vz, color, size, life, drag = 1.5, grav = -4) {
    const i = this.head; this.head = (this.head + 1) % N;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = color.r; this.col[i * 3 + 1] = color.g; this.col[i * 3 + 2] = color.b;
    this.size[i] = size; this.life[i] = life; this.max[i] = life; this.drag[i] = drag; this.grav[i] = grav;
  }

  firework(x, y, z, scale = 1) {
    const c = COLS[(Math.random() * COLS.length) | 0], c2 = COLS[(Math.random() * COLS.length) | 0];
    const n = 90;
    for (let k = 0; k < n; k++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      const sp = (7 + Math.random() * 1.5) * scale;
      this.emit(x, y, z, Math.cos(a) * s * sp, u * sp, Math.sin(a) * s * sp * 0.4, k % 3 ? c : c2, 0.55 * scale, 1.6 + Math.random() * 0.6, 1.8, -3);
    }
  }

  sparkle(x, y, z, n = 14, color) {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      this.emit(x, y, z, Math.cos(a) * 3, 2 + Math.random() * 4, Math.sin(a) * 3, color || COLS[(Math.random() * COLS.length) | 0], 0.35, 0.7 + Math.random() * 0.4, 2.5, -6);
    }
  }

  update(dt, pixelScale) {
    this.mat.uniforms.uScale.value = pixelScale;
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const f = Math.exp(-this.drag[i] * dt);
      this.vel[i * 3] *= f; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * f + this.grav[i] * dt; this.vel[i * 3 + 2] *= f;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const k = this.life[i] / this.max[i];
      this.alpha[i] = Math.max(0, Math.min(1, k * 1.6)) * (0.75 + 0.25 * Math.sin(i * 7 + this.life[i] * 30));
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.alpha.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }
}
