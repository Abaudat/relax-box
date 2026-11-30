// Coin Matsuri — post-processing: soft ink outlines (depth + normal edges), gentle bloom, output.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const OutlineShader = {
  uniforms: {
    tDiffuse: { value: null }, tNormal: { value: null }, tDepth: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) }, uWidth: { value: 1 },
    uNear: { value: 1 }, uFar: { value: 400 },
    uInk: { value: new THREE.Color('#3a2430') }, uStrength: { value: 0.62 },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse, tNormal, tDepth; uniform vec2 uRes; uniform float uWidth, uNear, uFar, uStrength; uniform vec3 uInk;
    varying vec2 vUv;
    float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
    void main(){
      vec4 col = texture2D(tDiffuse, vUv);
      vec2 px = uWidth / uRes;
      float d0 = lin(texture2D(tDepth, vUv).r);
      vec3 n0 = texture2D(tNormal, vUv).rgb * 2.0 - 1.0;
      float de = 0.0, ne = 0.0;
      vec2 offs[4]; offs[0] = vec2(px.x, 0.0); offs[1] = vec2(-px.x, 0.0); offs[2] = vec2(0.0, px.y); offs[3] = vec2(0.0, -px.y);
      for (int i = 0; i < 4; i++) {
        float d = lin(texture2D(tDepth, vUv + offs[i]).r);
        de = max(de, (d - d0) / d0);           // only the nearer side draws the line
        vec3 n = texture2D(tNormal, vUv + offs[i]).rgb * 2.0 - 1.0;
        ne = max(ne, 1.0 - dot(n0, n));
      }
      float e = max(smoothstep(0.035, 0.08, de), smoothstep(0.35, 0.75, ne) * 0.75);
      if (d0 > uFar * 0.98) e = 0.0;
      col.rgb = mix(col.rgb, uInk, e * uStrength);
      gl_FragColor = col;
    }`,
};

export class Post {
  constructor(renderer, scene, camera, { lowEnd = false, hide = [] } = {}) {
    this.renderer = renderer; this.scene = scene; this.camera = camera; this.hide = hide;
    this.normalMat = new THREE.MeshNormalMaterial();
    this.nrt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.nrt.depthTexture = new THREE.DepthTexture(1, 1);
    this.nrt.depthTexture.type = THREE.UnsignedIntType;
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: lowEnd ? 2 : 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.outline = new ShaderPass(OutlineShader);
    this.outline.uniforms.tNormal.value = this.nrt.texture;
    this.outline.uniforms.tDepth.value = this.nrt.depthTexture;
    this.composer.addPass(this.outline);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.28, 0.45, 1.0);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }
  setSize(w, h, pr) {
    this.composer.setPixelRatio(pr); this.composer.setSize(w, h);
    this.nrt.setSize(Math.round(w * pr), Math.round(h * pr));
    this.outline.uniforms.uRes.value.set(w * pr, h * pr);
    this.outline.uniforms.uWidth.value = Math.max(1, pr * 0.9);
  }
  render(dt) {
    const r = this.renderer, s = this.scene, c = this.camera;
    const vis = this.hide.map(o => o.visible);
    this.hide.forEach(o => { o.visible = false; });
    const bg = s.background; s.overrideMaterial = this.normalMat;
    r.setRenderTarget(this.nrt); r.setClearColor(0x8080ff, 1); r.clear(); r.render(s, c);
    s.overrideMaterial = null; r.setRenderTarget(null); r.setClearColor(0x000000, 0);
    this.hide.forEach((o, i) => { o.visible = vis[i]; });
    this.outline.uniforms.uNear.value = c.near; this.outline.uniforms.uFar.value = c.far;
    this.composer.render(dt);
  }
}
