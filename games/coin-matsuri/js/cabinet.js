// Coin Matsuri — the cabinet: playfield, pushers, upper stage, coin carriage, back panel, marquee and lanterns.
import * as THREE from 'three';
import { G, R } from './config.js';
import { PAL, fieldTexture, stripeTexture, backPanelTexture, marqueeTexture } from './art.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o });
function box(w, h, d, m, x, y, z, parent) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z); me.castShadow = true; me.receiveShadow = true; parent.add(me);
  return me;
}
function roundedBox(w, h, d, r, m) {
  const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3, curveSegments: 8 });
  geo.translate(0, 0, -d / 2);
  const me = new THREE.Mesh(geo, m); me.castShadow = true; me.receiveShadow = true; return me;
}

export const BACK_Z = G.BACK;
export const TOP_Y = G.UY + 16.6; // top of the cabinet (for framing)

export function buildCabinet(scene) {
  const root = new THREE.Group(); scene.add(root);
  const W = G.W;
  const out = { root, noOutline: [] };

  // ---- lower field floor
  const ft = fieldTexture(); ft.repeat.set(2.2, 2.2);
  const floorLen = G.EDGE - G.LIP + 6;
  const floor = box(2 * W + 0.4, 0.6, floorLen, mat('#ffffff', { map: ft, roughness: 0.75 }), 0, -0.3, G.EDGE - floorLen / 2, root);
  floor.castShadow = false;
  // front lip bar
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2 * W + 0.4, 20), mat(PAL.gold, { metalness: 0.5, roughness: 0.35 }));
  lip.rotation.z = Math.PI / 2; lip.position.set(0, -0.12, G.EDGE + 0.05); root.add(lip);
  // glowing edge strip (pulses on wins)
  out.edgeMat = new THREE.MeshStandardMaterial({ color: PAL.butter, emissive: PAL.butter, emissiveIntensity: 0.2 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 0.4, 0.18, 0.3), out.edgeMat);
  strip.position.set(0, -0.7, G.EDGE + 0.35); root.add(strip);
  // dark drop slot + cabinet front body below the edge
  box(2 * W + 2.6, 1.2, 3, mat('#3b2740', { roughness: 0.9 }), 0, -2.2, G.EDGE + 1.6, root);
  const body = box(2 * W + 2.6, 10, 1, mat(PAL.coral), 0, -7.6, G.EDGE + 3.4, root);
  body.castShadow = false;

  // ---- side walls: acrylic panes + coral rails + pillars
  const glass = new THREE.MeshPhysicalMaterial({ color: '#dff3ff', transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0, depthWrite: false });
  const railM = mat(PAL.coral);
  for (const sx of [-1, 1]) {
    const x = sx * (W + 0.15);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.2, G.EDGE - G.LIP + 0.6), glass);
    pane.position.set(x, 2.6, (G.EDGE + G.LIP) / 2 + 0.2); root.add(pane); out.noOutline.push(pane);
    box(0.5, 0.5, G.EDGE - G.LIP + 0.8, railM, x + sx * 0.1, 5.3, (G.EDGE + G.LIP) / 2 + 0.2, root);
    box(0.5, 0.9, G.EDGE - G.LIP + 0.8, mat(PAL.coralDeep), x + sx * 0.1, -0.2, (G.EDGE + G.LIP) / 2 + 0.2, root);
    // pillars framing the upper cabinet
    const ph = TOP_Y + 1;
    box(1.2, ph, 1.4, mat(PAL.coral), sx * (W + 0.9), ph / 2 - 0.5, G.LIP - 0.4, root);
    box(1.4, ph, 9, mat(PAL.coralDeep), sx * (W + 1.0), ph / 2 - 0.5, G.LIP - 5.6, root);
  }
  // top beam
  box(2 * W + 3.4, 1.2, 2.2, mat(PAL.coral), 0, TOP_Y, BACK_Z + 1.2, root);

  // ---- lower pusher
  const pusherLen = 14;
  const pt = stripeTexture(PAL.butter, '#fbe7a8', 10);
  const pTop = mat('#ffffff', { map: pt });
  const pSide = mat(PAL.butterDeep);
  out.pusher = new THREE.Mesh(new THREE.BoxGeometry(2 * W - 0.05, G.PT, pusherLen), [pSide, pSide, pTop, pSide, mat(PAL.butter), pSide]);
  out.pusher.castShadow = out.pusher.receiveShadow = true;
  root.add(out.pusher);

  // ---- upper stage
  const usTop = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 0.4, 0.5, 9), mat('#a9d3ee'));
  usTop.position.set(0, G.UY - 0.25, G.LIP - 4.5); usTop.receiveShadow = true; root.add(usTop);
  const usFront = box(2 * W + 0.4, G.UY - G.PT - 0.25, 0.6, mat(PAL.lilac), 0, (G.UY - 0.5 + G.PT + 0.25) / 2, G.LIP - 0.3, root);
  usFront.castShadow = false;
  // front-face lamps
  out.faceLamps = [];
  for (let i = 0; i < 15; i++) {
    const m = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: [PAL.butter, PAL.rose, PAL.mint][i % 3], emissiveIntensity: 0.5 });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), m);
    l.position.set(-W + 0.6 + i * (2 * W - 1.2) / 14, (G.UY + G.PT) / 2 + 0.2, G.LIP + 0.02); root.add(l); out.faceLamps.push(m);
  }
  // upper pusher
  out.upPusher = new THREE.Mesh(new THREE.BoxGeometry(2 * W - 0.05, G.UP_H, 12), [mat(PAL.mintDeep), mat(PAL.mintDeep), mat(PAL.mint), mat(PAL.mintDeep), mat(PAL.mint), mat(PAL.mintDeep)]);
  out.upPusher.castShadow = out.upPusher.receiveShadow = true;
  root.add(out.upPusher);

  // ---- coin carriage (drop guide) on a rail
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2 * W + 1, 10), mat(PAL.gold, { metalness: 0.5, roughness: 0.35 }));
  rail.rotation.z = Math.PI / 2; rail.position.set(0, G.DROP_Y + 0.9, G.DROP_Z); root.add(rail);
  const car = new THREE.Group();
  car.add(roundedBox(2.3, 1.1, 1.1, 0.35, mat(PAL.coral)));
  const carCoin = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.8, R * 0.8, 0.22, 24), mat(PAL.gold, { metalness: 0.5, roughness: 0.3 }));
  carCoin.rotation.x = Math.PI / 2; carCoin.position.set(0, 0.55, 0.62); car.add(carCoin);
  car.position.set(0, G.DROP_Y + 0.4, G.DROP_Z); root.add(car);
  out.carriage = car;

  // ---- back panel + marquee
  const bpH = TOP_Y - G.UY;
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 1.6, bpH), new THREE.MeshStandardMaterial({ map: backPanelTexture(), roughness: 0.85 }));
  bp.position.set(0, G.UY + bpH / 2, BACK_Z); bp.receiveShadow = true; root.add(bp);
  const mw = 2 * W - 0.4;
  const mq = new THREE.Mesh(new THREE.PlaneGeometry(mw, mw / 4), new THREE.MeshStandardMaterial({ map: marqueeTexture(), roughness: 0.6, emissive: '#ffffff', emissiveIntensity: 0.06 }));
  mq.position.set(0, G.UY + 11.3, BACK_Z + 0.6); root.add(mq);

  // ---- paper lanterns along the top beam
  out.lanterns = [];
  const lcols = [PAL.coral, PAL.butter, PAL.rose, PAL.mint, PAL.coral, PAL.sky, PAL.butter, PAL.rose];
  for (let i = 0; i < 8; i++) {
    const x = -W + 0.8 + i * (2 * W - 1.6) / 7;
    const g = new THREE.Group(); g.position.set(x, TOP_Y - 0.5, BACK_Z + 2.6); root.add(g);
    const m = new THREE.MeshStandardMaterial({ color: lcols[i], emissive: lcols[i], emissiveIntensity: 0.45, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 12), m); body.scale.set(1, 1.2, 1); body.position.y = -1.0; g.add(body);
    for (const yy of [-0.1, -1.9]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 14), mat(PAL.night)); cap.position.y = yy; g.add(cap); }
    out.lanterns.push({ g, m, ph: Math.random() * 6 });
  }

  out.update = (sim, t) => {
    out.pusher.position.set(0, G.PT / 2, sim.face - pusherLen / 2);
    out.upPusher.position.set(0, G.UY + G.UP_H / 2, sim.upFace - 6);
    for (const l of out.lanterns) l.g.rotation.z = Math.sin(t * 0.9 + l.ph) * 0.05;
    out.faceLamps.forEach((m, i) => { m.emissiveIntensity = 0.3 + 0.3 * (0.5 + 0.5 * Math.sin(t * 2.2 - i * 0.7)); });
    out.edgeMat.emissiveIntensity += (0.2 - out.edgeMat.emissiveIntensity) * 0.05;
  };
  return out;
}
