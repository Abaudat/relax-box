// Coin Matsuri — the cabinet: playfield, pushers, upper stage with checker gates, back panel, slot screen,
// jackpot dish, marquee, paper lanterns, side chutes.
import * as THREE from 'three';
import { G, R } from './sim.js';
import { PAL, fieldTexture, stripeTexture, backPanelTexture, marqueeTexture, dishTexture, HOLES } from './art.js';

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...o });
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

export function buildCabinet(scene, slotTexture) {
  const root = new THREE.Group(); scene.add(root);
  const W = G.W;
  const out = { root };

  // ---- lower field floor
  const ft = fieldTexture(); ft.repeat.set(2.2, 2.2);
  const floorLen = G.EDGE - G.LIP + 6;
  const floor = box(2 * W + 0.4, 0.6, floorLen, mat('#ffffff', { map: ft, roughness: 0.7 }), 0, -0.3, G.EDGE - floorLen / 2, root);
  floor.castShadow = false;
  // front lip bar
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2 * W + 0.4, 20), mat(PAL.gold, { metalness: 0.6, roughness: 0.3 }));
  lip.rotation.z = Math.PI / 2; lip.position.set(0, -0.12, G.EDGE + 0.05); root.add(lip);
  // glowing edge strip (pulses on wins)
  out.edgeMat = new THREE.MeshStandardMaterial({ color: PAL.butter, emissive: PAL.butter, emissiveIntensity: 0.25 });
  const strip = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 0.4, 0.18, 0.3), out.edgeMat);
  strip.position.set(0, -0.7, G.EDGE + 0.35); root.add(strip);
  // dark drop slot + cabinet front body below the edge
  box(2 * W + 2.6, 1.2, 3, mat('#3b2740', { roughness: 0.9 }), 0, -2.2, G.EDGE + 1.6, root);
  const body = box(2 * W + 2.6, 10, 1, mat(PAL.coral), 0, -7.6, G.EDGE + 3.4, root);
  body.castShadow = false;
  const tray = box(2 * W - 1, 0.5, 2.2, mat(PAL.gold, { metalness: 0.55, roughness: 0.35 }), 0, -3.0, G.EDGE + 2.6, root);
  tray.castShadow = false;

  // ---- side walls: acrylic panes + coral rails + pillars
  const glass = new THREE.MeshPhysicalMaterial({ color: '#dff3ff', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false });
  const railM = mat(PAL.coral);
  for (const sx of [-1, 1]) {
    const x = sx * (W + 0.15);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.2, G.EDGE - G.LIP + 0.6), glass);
    pane.position.set(x, 2.6, (G.EDGE + G.LIP) / 2 + 0.2); root.add(pane);
    box(0.5, 0.5, G.EDGE - G.LIP + 0.8, railM, x + sx * 0.1, 5.3, (G.EDGE + G.LIP) / 2 + 0.2, root);
    box(0.5, 0.9, G.EDGE - G.LIP + 0.8, mat(PAL.coralDeep), x + sx * 0.1, -0.2, (G.EDGE + G.LIP) / 2 + 0.2, root);
    // tall pillars framing the upper cabinet
    box(1.2, 30, 1.4, mat(PAL.coral), sx * (W + 0.9), G.UY + 12, G.LIP - 0.4, root);
    box(1.4, 31, 9, mat(PAL.coralDeep), sx * (W + 1.0), G.UY + 12, G.LIP - 5.6, root);
  }

  // ---- lower pusher
  const pusherLen = 14;
  const pt = stripeTexture(PAL.butter, '#fbe7a8', 10); pt.repeat.set(1, 1);
  const pTop = mat('#ffffff', { map: pt });
  const pSide = mat(PAL.butterDeep);
  out.pusher = new THREE.Mesh(new THREE.BoxGeometry(2 * W - 0.05, G.PT, pusherLen), [pSide, pSide, pTop, pSide, mat(PAL.butter), pSide]);
  out.pusher.castShadow = out.pusher.receiveShadow = true;
  root.add(out.pusher);
  out.pusherLen = pusherLen;

  // ---- upper stage
  const ust = mat(PAL.sky);
  const usTop = new THREE.Mesh(new THREE.BoxGeometry(2 * W + 0.4, 0.5, 9), mat('#bfe0f4'));
  usTop.position.set(0, G.UY - 0.25, G.LIP - 4.5); usTop.receiveShadow = true; root.add(usTop);
  const usFront = box(2 * W + 0.4, G.UY - G.PT - 0.25, 0.6, mat(PAL.lilac), 0, (G.UY - 0.5 + G.PT + 0.25) / 2, G.LIP - 0.3, root);
  usFront.castShadow = false;
  // front-face lamps
  out.faceLamps = [];
  for (let i = 0; i < 15; i++) {
    const m = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: [PAL.butter, PAL.rose, PAL.mint][i % 3], emissiveIntensity: 0.5 });
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), m);
    l.position.set(-W + 0.6 + i * (2 * W - 1.2) / 14, (G.UY + G.PT) / 2 + 0.2, G.LIP + 0.02); root.add(l); out.faceLamps.push(m);
  }
  // checker gates: arches over the lanes at the lip
  out.gates = [];
  G.LANES.forEach((x, i) => {
    const col = [PAL.coral, PAL.mint, PAL.sky][i];
    const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.15, roughness: 0.4 });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.16, 10, 24, Math.PI), m);
    arch.position.set(x, G.UY, G.LIP - 0.5); arch.castShadow = true; root.add(arch);
    // lane mouth marking
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(G.LANE_HW * 2 + 0.3, 1.6), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, transparent: true, opacity: 0.55 }));
    mouth.rotation.x = -Math.PI / 2; mouth.position.set(x, G.UY + 0.01, G.LIP - 0.8); root.add(mouth);
    out.gates.push({ m, pulse: 0 });
  });
  // upper pusher
  out.upPusher = new THREE.Mesh(new THREE.BoxGeometry(2 * W - 0.05, G.UP_H, 10), [mat(PAL.mintDeep), mat(PAL.mintDeep), mat(PAL.mint), mat(PAL.mintDeep), mat(PAL.mint), mat(PAL.mintDeep)]);
  out.upPusher.castShadow = out.upPusher.receiveShadow = true;
  root.add(out.upPusher);

  // ---- coin carriage (drop guide) on a rail
  const railZ = G.DROP_Z;
  const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2 * W + 1, 10), mat(PAL.gold, { metalness: 0.5, roughness: 0.35 }));
  rail.rotation.z = Math.PI / 2; rail.position.set(0, G.DROP_Y + 0.9, railZ); root.add(rail);
  const car = new THREE.Group();
  const carBody = roundedBox(2.3, 1.1, 1.1, 0.35, mat(PAL.coral)); car.add(carBody);
  const carCoin = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.8, R * 0.8, 0.22, 24), mat(PAL.gold, { metalness: 0.6, roughness: 0.3 }));
  carCoin.rotation.x = Math.PI / 2; carCoin.position.set(0, 0.55, 0.62); car.add(carCoin);
  car.position.set(0, G.DROP_Y + 0.4, railZ); root.add(car);
  out.carriage = car;

  // ---- back panel
  const backZ = -16.4;
  const bp = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 1.6, 28), new THREE.MeshStandardMaterial({ map: backPanelTexture(), roughness: 0.8 }));
  bp.position.set(0, G.UY + 12, backZ); bp.receiveShadow = true; root.add(bp);
  // slot screen with coral frame
  const sw = 11.6, sh = sw * 300 / 512;
  out.screenY = G.UY + 8.6;
  const frame = roundedBox(sw + 1.2, sh + 1.2, 0.6, 0.9, mat(PAL.coral)); frame.position.set(0, out.screenY, backZ + 0.35); root.add(frame);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: slotTexture, toneMapped: false }));
  screen.position.set(0, out.screenY, backZ + 0.8); root.add(screen);

  // ---- jackpot dish
  const dishG = new THREE.Group();
  dishG.position.set(0, G.UY + 17.5, backZ + 2.2);
  dishG.rotation.x = -0.55; // tilted up toward the player
  root.add(dishG);
  const dishR = 3.7;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(dishR + 0.15, 0.32, 12, 64), mat(PAL.lilacDeep));
  dishG.add(rim);
  const spin = new THREE.Group(); dishG.add(spin);
  const dish = new THREE.Mesh(new THREE.CircleGeometry(dishR, 64), new THREE.MeshStandardMaterial({ map: dishTexture(), roughness: 0.5 }));
  dish.position.z = -0.02; spin.add(dish);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(dishR + 0.1, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  dome.visible = false;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: PAL.butter, emissiveIntensity: 1.4, roughness: 0.3 }));
  ball.visible = false; spin.add(ball);
  // hole glow markers (index 0 = JP)
  out.holeMarks = [];
  for (let i = 0; i < HOLES; i++) {
    const a = i / HOLES * Math.PI * 2, hr = dishR * 0.55;
    const m = new THREE.MeshStandardMaterial({ color: '#000', emissive: i === 0 ? PAL.gold : PAL.cream, emissiveIntensity: 0, transparent: true, opacity: 0.9 });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 24), m);
    ring.position.set(Math.cos(a) * hr, -Math.sin(a) * hr, 0.02); spin.add(ring); out.holeMarks.push(m);
  }
  out.dish = { group: dishG, spin, ball, r: dishR };

  // ---- marquee + lanterns
  const mq = new THREE.Mesh(new THREE.PlaneGeometry(2 * W + 2.4, (2 * W + 2.4) / 4), new THREE.MeshStandardMaterial({ map: marqueeTexture(), emissive: '#ffffff', emissiveIntensity: 0.12, emissiveMap: null, roughness: 0.6 }));
  mq.position.set(0, G.UY + 26.2, backZ + 1.2); root.add(mq);
  out.lanterns = [];
  const lcols = [PAL.coral, PAL.butter, PAL.rose, PAL.mint, PAL.coral, PAL.sky, PAL.butter, PAL.rose];
  for (let i = 0; i < 8; i++) {
    const x = -W + 0.6 + i * (2 * W - 1.2) / 7;
    const y = G.UY + 23.4 + Math.sin(i / 7 * Math.PI) * 0.5;
    const g = new THREE.Group(); g.position.set(x, y, backZ + 1.4); root.add(g);
    const m = new THREE.MeshStandardMaterial({ color: lcols[i], emissive: lcols[i], emissiveIntensity: 0.55, roughness: 0.6 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.75, 18, 12), m); body.scale.set(1, 1.2, 1); body.position.y = -0.9; g.add(body);
    for (const yy of [-0.02, -1.8]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.2, 14), mat(PAL.night)); cap.position.y = yy; g.add(cap); }
    out.lanterns.push({ g, m, ph: Math.random() * 6 });
  }
  const string = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(out.lanterns.map(l => l.g.position.clone())), 64, 0.05, 6), mat(PAL.night));
  root.add(string);

  // ---- side chutes (coin showers)
  out.chutes = [];
  for (const sx of [-1, 1]) {
    const m = mat(PAL.lilac);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 2.2, 20, 1, true), m);
    m.side = THREE.DoubleSide;
    c.position.set(sx * (W - 0.7), 7.6, -5.2); c.rotation.z = sx * 0.9; root.add(c);
    const rimC = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.14, 8, 20), mat(PAL.butter));
    rimC.position.copy(c.position).add(new THREE.Vector3(-sx * 0.85, -0.65, 0)); rimC.rotation.set(Math.PI / 2, 0, sx * 0.9); root.add(rimC);
    out.chutes.push({ x: sx * (W - 1.8), y: 7.0, z: -5.2, dir: -sx });
  }

  out.update = (sim, t) => {
    out.pusher.position.set(0, G.PT / 2, sim.face - pusherLen / 2);
    out.upPusher.position.set(0, G.UY + G.UP_H / 2, sim.upFace - 5);
    for (const l of out.lanterns) { l.g.rotation.z = Math.sin(t * 0.9 + l.ph) * 0.05; }
    for (const gt of out.gates) { gt.pulse = Math.max(0, gt.pulse - 0.02); gt.m.emissiveIntensity = 0.15 + gt.pulse * 1.6; }
    out.faceLamps.forEach((m, i) => { m.emissiveIntensity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.2 - i * 0.7)); });
    out.dish.spin.rotation.z = t * 0.25;
    out.edgeMat.emissiveIntensity += (0.25 - out.edgeMat.emissiveIntensity) * 0.05;
  };
  return out;
}
