import * as THREE from 'three';
import type { WorldMaterialLibrary } from './materials';

function addBox(
  parent: THREE.Group,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

function addCyl(
  parent: THREE.Group,
  rt: number,
  rb: number,
  h: number,
  segs: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segs), mat);
  m.position.set(x, y, z);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Modern 3-seat Sofa (sculpted bullnose cushions, wood plinth, bolster armrests, plush pillows) */
export function createSofa(
  mats: WorldMaterialLibrary,
  fabricMat: THREE.Material,
  accentPillowMat: THREE.Material,
  woodMat: THREE.Material,
  width = 2.15,
): THREE.Group {
  const g = new THREE.Group();
  const legH = 0.14;
  // 4 tapered legs + subtle recessed wood plinth rail
  const lx = width * 0.44;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addCyl(g, 0.025, 0.017, legH, 10, sx * lx, legH / 2, sz * 0.36, woodMat, false);
    }
  }
  addBox(g, width - 0.04, 0.045, 0.84, 0, legH + 0.02, 0, woodMat, false);
  // Base deck
  addBox(g, width, 0.16, 0.88, 0, legH + 0.11, 0, fabricMat);

  // 3 sculpted seat cushions with soft rounded front bullnose edge
  const cw = (width - 0.28) / 3;
  const noseGeo = new THREE.CylinderGeometry(0.072, 0.072, cw - 0.03, 12);
  noseGeo.rotateZ(Math.PI / 2);
  for (let i = -1; i <= 1; i++) {
    addBox(g, cw - 0.025, 0.145, 0.64, i * cw, legH + 0.255, 0.0, fabricMat);
    const nose = new THREE.Mesh(noseGeo, fabricMat);
    nose.position.set(i * cw, legH + 0.255, 0.32);
    nose.castShadow = true;
    nose.receiveShadow = true;
    g.add(nose);
  }

  // Backrest frame + plump slightly reclined cushions
  addBox(g, width, 0.54, 0.15, 0, legH + 0.44, -0.37, fabricMat);
  for (let i = -1; i <= 1; i++) {
    const backCush = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), fabricMat);
    backCush.scale.set((cw - 0.04) / 0.48, 0.82, 0.36);
    backCush.position.set(i * cw, legH + 0.49, -0.22);
    backCush.rotation.x = -0.14;
    backCush.castShadow = true;
    backCush.receiveShadow = true;
    g.add(backCush);
  }

  // Left & Right armrests with rounded top bolster
  const armTopGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.88, 12);
  armTopGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const ax = side * (width / 2 - 0.07);
    addBox(g, 0.14, 0.36, 0.88, ax, legH + 0.33, 0, fabricMat);
    const armTop = new THREE.Mesh(armTopGeo, fabricMat);
    armTop.position.set(ax, legH + 0.51, 0);
    armTop.castShadow = true;
    g.add(armTop);
  }

  // Two plush sculpted throw pillows
  const pillowGeo = new THREE.SphereGeometry(0.2, 14, 10);
  const p1 = new THREE.Mesh(pillowGeo, accentPillowMat);
  p1.scale.set(0.92, 0.86, 0.34);
  p1.position.set(-width * 0.34, legH + 0.47, -0.05);
  p1.rotation.set(-0.22, 0.32, 0.16);
  g.add(p1);
  const p2 = new THREE.Mesh(pillowGeo, accentPillowMat);
  p2.scale.set(0.92, 0.86, 0.34);
  p2.position.set(width * 0.34, legH + 0.47, -0.05);
  p2.rotation.set(-0.22, -0.32, -0.16);
  g.add(p2);

  return g;
}

/** Accent Armchair with rounded seat cushion & sculpted backrest */
export function createArmchair(
  mats: WorldMaterialLibrary,
  seatMat: THREE.Material,
  woodMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  for (const sx of [-0.3, 0.3]) {
    for (const sz of [-0.3, 0.3]) {
      addCyl(g, 0.022, 0.015, 0.21, 10, sx, 0.105, sz, woodMat, false);
    }
  }
  addBox(g, 0.74, 0.05, 0.72, 0, 0.22, 0, woodMat, false);
  addBox(g, 0.72, 0.14, 0.7, 0, 0.3, 0, seatMat);

  const seatCush = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), seatMat);
  seatCush.scale.set(1.04, 0.24, 1.0);
  seatCush.position.set(0, 0.42, 0.03);
  seatCush.castShadow = true;
  seatCush.receiveShadow = true;
  g.add(seatCush);

  const backCush = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), seatMat);
  backCush.scale.set(1.06, 0.72, 0.28);
  backCush.position.set(0, 0.62, -0.28);
  backCush.rotation.x = -0.14;
  backCush.castShadow = true;
  g.add(backCush);

  addBox(g, 0.08, 0.32, 0.72, -0.35, 0.48, 0, woodMat);
  addBox(g, 0.08, 0.32, 0.72, 0.35, 0.48, 0, woodMat);
  return g;
}

/** Coffee Table with decor tray & books */
export function createCoffeeTable(
  mats: WorldMaterialLibrary,
  topMat: THREE.Material,
  legMat: THREE.Material,
  round = false,
): THREE.Group {
  const g = new THREE.Group();
  if (round) {
    addCyl(g, 0.52, 0.52, 0.05, 20, 0, 0.4, 0, topMat);
    addCyl(g, 0.18, 0.24, 0.38, 16, 0, 0.19, 0, legMat);
  } else {
    addBox(g, 1.15, 0.05, 0.64, 0, 0.4, 0, topMat);
    addBox(g, 1.05, 0.03, 0.52, 0, 0.16, 0, topMat, false);
    for (const sx of [-0.5, 0.5]) {
      for (const sz of [-0.25, 0.25]) {
        addBox(g, 0.04, 0.38, 0.04, sx, 0.19, sz, legMat, false);
      }
    }
  }
  // Decor book stack + ceramic bowl
  addBox(g, 0.24, 0.035, 0.18, -0.18, 0.445, 0.05, mats.fabricNavy, false);
  addBox(g, 0.2, 0.028, 0.15, -0.16, 0.475, 0.04, mats.fabricCream, false);
  addCyl(g, 0.08, 0.05, 0.06, 12, 0.2, 0.455, -0.06, mats.porcelain, false);
  return g;
}

/** Low Media Console + Flat-Screen TV */
export function createMediaConsole(
  mats: WorldMaterialLibrary,
  woodMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 1.85, 0.44, 0.44, 0, 0.3, 0, woodMat);
  // Legs
  for (const sx of [-0.82, 0.82]) {
    for (const sz of [-0.16, 0.16]) {
      addCyl(g, 0.02, 0.015, 0.08, 8, sx, 0.04, sz, mats.ironMetal, false);
    }
  }
  // Drawer handles
  for (const sx of [-0.55, 0, 0.55]) {
    addBox(g, 0.16, 0.02, 0.03, sx, 0.34, 0.23, mats.warmBrass, false);
  }
  // TV Stand & Slim 55-inch Screen
  addBox(g, 0.48, 0.03, 0.22, 0, 0.535, -0.02, mats.ironMetal, false);
  addBox(g, 0.08, 0.18, 0.05, 0, 0.62, -0.04, mats.ironMetal, false);
  addBox(g, 1.32, 0.76, 0.045, 0, 1.02, -0.04, mats.ironMetal);
  addBox(g, 1.26, 0.7, 0.01, 0, 1.02, -0.015, mats.screenBlack, false);
  return g;
}

/** Queen / Double Bed with upholstered headboard detail, sculpted duvet fold, and plump pillows */
export function createBed(
  mats: WorldMaterialLibrary,
  frameMat: THREE.Material,
  duvetMat: THREE.Material,
  throwMat: THREE.Material,
  width = 1.65,
): THREE.Group {
  const g = new THREE.Group();
  const len = 2.1;
  // Legs
  for (const sx of [-width * 0.44, width * 0.44]) {
    for (const sz of [-len * 0.44, len * 0.44]) {
      addBox(g, 0.07, 0.16, 0.07, sx, 0.08, sz, frameMat, false);
    }
  }
  // Base platform
  addBox(g, width + 0.08, 0.18, len + 0.06, 0, 0.25, 0, frameMat);
  // Headboard + inset soft upholstered cushion panel
  addBox(g, width + 0.12, 1.06, 0.09, 0, 0.62, -len / 2 - 0.02, frameMat);
  addBox(g, width - 0.04, 0.64, 0.05, 0, 0.78, -len / 2 + 0.03, mats.fabricCream, false);
  // White sheet mattress
  addBox(g, width - 0.04, 0.22, len - 0.06, 0, 0.44, 0, mats.porcelain);
  // Duvet blanket with soft rolled top fold
  addBox(g, width + 0.03, 0.24, len * 0.7, 0, 0.45, len * 0.15, duvetMat);
  const foldGeo = new THREE.CylinderGeometry(0.065, 0.065, width + 0.04, 12);
  foldGeo.rotateZ(Math.PI / 2);
  const fold = new THREE.Mesh(foldGeo, mats.fabricCream);
  fold.position.set(0, 0.56, -len * 0.19);
  g.add(fold);
  // Folded accent throw at foot of bed
  addBox(g, width + 0.05, 0.06, 0.42, 0, 0.58, len * 0.34, throwMat, false);

  // Plump sculpted main pillows + tilted accent cushions
  const mainPillowGeo = new THREE.SphereGeometry(0.24, 14, 10);
  for (const side of [-1, 1]) {
    const mp = new THREE.Mesh(mainPillowGeo, mats.fabricCream);
    mp.scale.set((width * 0.42) / 0.48, 0.38, 0.85);
    mp.position.set(side * width * 0.24, 0.62, -len * 0.35);
    mp.rotation.x = 0.22;
    g.add(mp);

    const ap = new THREE.Mesh(mainPillowGeo, throwMat);
    ap.scale.set((width * 0.28) / 0.48, 0.35, 0.54);
    ap.position.set(side * width * 0.2, 0.64, -len * 0.22);
    ap.rotation.set(0.32, -side * 0.12, 0);
    g.add(ap);
  }

  return g;
}

/** Nightstand with bedside warm lamp */
export function createNightstand(
  mats: WorldMaterialLibrary,
  woodMat: THREE.Material,
  withLamp = true,
): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.52, 0.46, 0.44, 0, 0.29, 0, woodMat);
  for (const sx of [-0.21, 0.21]) {
    for (const sz of [-0.17, 0.17]) {
      addCyl(g, 0.018, 0.014, 0.06, 6, sx, 0.03, sz, mats.ironMetal, false);
    }
  }
  addBox(g, 0.14, 0.02, 0.025, 0, 0.4, 0.23, mats.warmBrass, false);
  if (withLamp) {
    addCyl(g, 0.07, 0.08, 0.16, 12, 0, 0.6, 0, mats.porcelain, false);
    addCyl(g, 0.11, 0.15, 0.19, 14, 0, 0.77, 0, mats.interiorLampGlow, false);
  }
  return g;
}

/** Wardrobe / Closet */
export function createWardrobe(
  mats: WorldMaterialLibrary,
  bodyMat: THREE.Material,
  width = 1.5,
): THREE.Group {
  const g = new THREE.Group();
  addBox(g, width, 2.15, 0.58, 0, 1.075, 0, bodyMat);
  // Center vertical reveal
  addBox(g, 0.015, 2.08, 0.02, 0, 1.08, 0.29, mats.ironMetal, false);
  // Long vertical brushed handles
  addBox(g, 0.02, 0.52, 0.035, -0.07, 1.12, 0.305, mats.warmBrass, false);
  addBox(g, 0.02, 0.52, 0.035, 0.07, 1.12, 0.305, mats.warmBrass, false);
  return g;
}

/** Modern Desk + Chair + Laptop/Lamp */
export function createDeskSetup(
  mats: WorldMaterialLibrary,
  woodMat: THREE.Material,
  chairFabric: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  // Desk top & trestle frame
  addBox(g, 1.35, 0.05, 0.65, 0, 0.74, 0, woodMat);
  addBox(g, 0.04, 0.72, 0.58, -0.62, 0.36, 0, mats.ironMetal, false);
  addBox(g, 0.04, 0.72, 0.58, 0.62, 0.36, 0, mats.ironMetal, false);
  // Drawer unit on right
  addBox(g, 0.38, 0.42, 0.56, 0.42, 0.5, 0, woodMat);
  // Laptop / Monitor
  addBox(g, 0.48, 0.3, 0.025, -0.1, 0.98, -0.18, mats.screenBlack, false);
  addBox(g, 0.05, 0.14, 0.05, -0.1, 0.82, -0.2, mats.brushedSteel, false);
  // Desk Lamp
  addCyl(g, 0.06, 0.07, 0.02, 10, 0.42, 0.77, -0.15, mats.warmBrass, false);
  addCyl(g, 0.012, 0.012, 0.34, 8, 0.42, 0.94, -0.15, mats.warmBrass, false);
  addCyl(g, 0.07, 0.1, 0.11, 10, 0.38, 1.1, -0.12, mats.interiorLampGlow, false);

  // Desk Chair tucked slightly out
  const ch = new THREE.Group();
  ch.position.set(-0.08, 0, 0.54);
  ch.rotation.y = Math.PI + 0.16;
  addCyl(g, 0.24, 0.24, 0.03, 12, 0, 0.04, 0, mats.ironMetal, false);
  addCyl(g, 0.025, 0.025, 0.4, 8, 0, 0.24, 0, mats.ironMetal, false);
  addBox(g, 0.46, 0.07, 0.44, 0, 0.46, 0, chairFabric);
  addBox(g, 0.44, 0.4, 0.07, 0, 0.68, -0.2, chairFabric);
  g.add(ch);
  return g;
}

/** Full Modular Kitchen Counter Run (base cabinets, quartz top, sink + faucet, induction range, upper cabinets) */
export function createKitchenRun(
  mats: WorldMaterialLibrary,
  cabinetMat: THREE.Material,
  counterMat: THREE.Material,
  length = 3.6,
): THREE.Group {
  const g = new THREE.Group();
  // Base cabinetry
  addBox(g, length, 0.86, 0.64, 0, 0.43, 0, cabinetMat);
  // Countertop
  addBox(g, length + 0.04, 0.05, 0.68, 0, 0.885, 0.01, counterMat);
  // Backsplash
  addBox(g, length, 0.56, 0.03, 0, 1.18, -0.31, mats.porcelain, false);
  // Upper cabinets
  addBox(g, length * 0.62, 0.68, 0.36, -length * 0.18, 1.82, -0.14, cabinetMat);
  // Range hood over stove side
  addBox(g, 0.72, 0.16, 0.44, length * 0.26, 1.66, -0.1, mats.brushedSteel, false);
  addBox(g, 0.26, 0.62, 0.26, length * 0.26, 2.04, -0.18, mats.brushedSteel, false);

  // Induction cooktop + oven front on right third
  addBox(g, 0.64, 0.015, 0.52, length * 0.26, 0.918, 0.02, mats.screenBlack, false);
  addBox(g, 0.62, 0.54, 0.03, length * 0.26, 0.46, 0.32, mats.screenBlack, false);
  addBox(g, 0.54, 0.025, 0.04, length * 0.26, 0.68, 0.34, mats.brushedSteel, false);

  // Undermount stainless sink + gooseneck faucet on left third
  addBox(g, 0.62, 0.02, 0.44, -length * 0.22, 0.915, 0.02, mats.brushedSteel, false);
  addCyl(g, 0.016, 0.016, 0.28, 8, -length * 0.22, 1.04, -0.22, mats.chrome, false);
  addBox(g, 0.025, 0.025, 0.18, -length * 0.22, 1.18, -0.14, mats.chrome, false);

  // Cabinet drawer handles
  const doors = Math.max(3, Math.floor(length / 0.65));
  for (let i = 0; i < doors; i++) {
    const x = -length / 2 + (i + 0.5) * (length / doors);
    addBox(g, 0.14, 0.018, 0.025, x, 0.74, 0.33, mats.warmBrass, false);
  }

  // Warm under-cabinet LED task light strip
  addBox(g, length * 0.58, 0.014, 0.028, -length * 0.18, 1.47, -0.18, mats.interiorLampGlow, false);

  // Lived-in countertop props: stainless espresso machine, ceramic mugs, oak cutting board & knife block
  const espressoX = -length * 0.01;
  addBox(g, 0.24, 0.3, 0.24, espressoX, 1.06, -0.12, mats.brushedSteel, false);
  addBox(g, 0.22, 0.03, 0.14, espressoX, 0.93, 0.04, mats.ironMetal, false);
  addCyl(g, 0.032, 0.028, 0.075, 10, espressoX - 0.05, 0.985, 0.05, mats.porcelain, false);
  addCyl(g, 0.032, 0.028, 0.075, 10, espressoX + 0.05, 0.985, 0.05, mats.porcelain, false);

  // Walnut cutting board & angled knife block near prep zone
  addBox(g, 0.34, 0.022, 0.24, -length * 0.42, 0.922, 0.04, mats.walnutWood, false);
  const block = addBox(g, 0.12, 0.2, 0.16, -length * 0.43, 1.01, -0.18, mats.honeyOakWood, false);
  block.rotation.x = -0.22;

  return g;
}

/** Modern Refrigerator */
export function createRefrigerator(
  mats: WorldMaterialLibrary,
  bodyMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.84, 1.92, 0.72, 0, 0.96, 0, bodyMat);
  // Horizontal split seam
  addBox(g, 0.85, 0.02, 0.02, 0, 0.66, 0.36, mats.ironMetal, false);
  // Vertical handles
  addBox(g, 0.022, 0.58, 0.04, -0.34, 1.24, 0.38, mats.chrome, false);
  addBox(g, 0.022, 0.32, 0.04, -0.34, 0.44, 0.38, mats.chrome, false);
  return g;
}

/** Kitchen Island with 2 Bar Stools */
export function createKitchenIsland(
  mats: WorldMaterialLibrary,
  cabinetMat: THREE.Material,
  counterMat: THREE.Material,
  stoolMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 1.9, 0.86, 0.82, 0, 0.43, 0, cabinetMat);
  addBox(g, 2.02, 0.055, 0.98, 0, 0.89, 0.06, counterMat);
  // Fruit bowl
  addCyl(g, 0.15, 0.09, 0.08, 12, -0.3, 0.96, 0, mats.porcelain, false);
  // Two bar stools on front overhang
  for (const sx of [-0.46, 0.46]) {
    const st = new THREE.Group();
    st.position.set(sx, 0, 0.62);
    for (const lx of [-0.14, 0.14]) {
      for (const lz of [-0.14, 0.14]) {
        addCyl(st, 0.014, 0.012, 0.62, 6, lx, 0.31, lz, mats.ironMetal, false);
      }
    }
    addBox(st, 0.34, 0.06, 0.34, 0, 0.64, 0, stoolMat);
    addBox(st, 0.34, 0.18, 0.05, 0, 0.74, 0.15, stoolMat, false);
    g.add(st);
  }
  return g;
}

/** Dining Table + Chairs */
export function createDiningSet(
  mats: WorldMaterialLibrary,
  woodMat: THREE.Material,
  chairSeatMat: THREE.Material,
  seats = 4,
): THREE.Group {
  const g = new THREE.Group();
  const tw = seats >= 4 ? 1.45 : 1.15;
  addBox(g, tw, 0.05, 0.84, 0, 0.74, 0, woodMat);
  for (const sx of [-tw * 0.42, tw * 0.42]) {
    for (const sz of [-0.34, 0.34]) {
      addCyl(g, 0.028, 0.02, 0.72, 8, sx, 0.36, sz, woodMat, false);
    }
  }
  const positions: Array<[number, number, number]> =
    seats >= 4
      ? [
          [-0.36, 0.56, Math.PI],
          [0.36, 0.56, Math.PI],
          [-0.36, -0.56, 0],
          [0.36, -0.56, 0],
        ]
      : [
          [-0.28, 0.54, Math.PI],
          [0.28, 0.54, Math.PI],
          [0, -0.54, 0],
        ];
  for (const [cx, cz, ry] of positions) {
    const ch = new THREE.Group();
    ch.position.set(cx, 0, cz);
    ch.rotation.y = ry;
    for (const lx of [-0.18, 0.18]) {
      for (const lz of [-0.18, 0.18]) {
        addCyl(ch, 0.016, 0.013, 0.44, 6, lx, 0.22, lz, woodMat, false);
      }
    }
    addBox(ch, 0.42, 0.05, 0.42, 0, 0.45, 0, chairSeatMat);
    addBox(ch, 0.42, 0.38, 0.045, 0, 0.66, -0.19, woodMat);
    g.add(ch);
  }
  return g;
}

/** Bathroom Vanity with Vessel Sink + Backlit Mirror */
export function createBathroomVanity(
  mats: WorldMaterialLibrary,
  woodMat: THREE.Material,
  doubleSink = false,
): THREE.Group {
  const g = new THREE.Group();
  const w = doubleSink ? 1.55 : 1.05;
  // Floating vanity cabinet
  addBox(g, w, 0.52, 0.52, 0, 0.58, 0, woodMat);
  addBox(g, w + 0.04, 0.045, 0.55, 0, 0.86, 0.01, mats.quartzCounter);
  const sinkXs = doubleSink ? [-0.4, 0.4] : [0];
  for (const sx of sinkXs) {
    addCyl(g, 0.21, 0.16, 0.11, 16, sx, 0.93, 0.02, mats.porcelain, false);
    addCyl(g, 0.014, 0.014, 0.16, 8, sx, 0.96, -0.2, mats.chrome, false);
    addBox(g, 0.02, 0.02, 0.12, sx, 1.03, -0.14, mats.chrome, false);
  }
  // Wall mirror with soft backlit border
  addBox(g, w * 0.92, 0.86, 0.03, 0, 1.56, -0.24, mats.interiorLampGlow, false);
  addBox(g, w * 0.86, 0.8, 0.02, 0, 1.56, -0.22, mats.mirrorGlass, false);
  return g;
}

/** Modern Porcelain Toilet */
export function createToilet(mats: WorldMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addBox(g, 0.42, 0.82, 0.22, 0, 0.41, -0.22, mats.porcelain);
  addCyl(g, 0.2, 0.14, 0.4, 14, 0, 0.2, 0.08, mats.porcelain);
  addBox(g, 0.36, 0.04, 0.44, 0, 0.42, 0.06, mats.porcelain, false);
  addCyl(g, 0.022, 0.022, 0.02, 8, 0, 0.83, -0.22, mats.chrome, false);
  return g;
}

/** Walk-in Glass Shower Enclosure */
export function createWalkInShower(mats: WorldMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Low stone shower tray
  addBox(g, 1.18, 0.06, 1.18, 0, 0.03, 0, mats.porcelain, false);
  // Drain plate
  addBox(g, 0.14, 0.01, 0.14, 0, 0.065, 0, mats.chrome, false);
  // Rainfall riser + head
  addCyl(g, 0.016, 0.016, 1.95, 8, 0, 1.05, -0.52, mats.chrome, false);
  addCyl(g, 0.14, 0.14, 0.025, 14, 0, 2.02, -0.28, mats.chrome, false);
  // Glass partition panel with charcoal metal frame
  addBox(g, 0.03, 2.1, 1.16, 0.58, 1.08, 0, mats.showerGlass, false);
  addBox(g, 0.04, 2.12, 0.04, 0.58, 1.08, 0.58, mats.ironMetal, false);
  addBox(g, 0.04, 0.04, 1.18, 0.58, 2.12, 0, mats.ironMetal, false);
  return g;
}

/** Freestanding Oval Soaking Tub (Building 2 signature feature) */
export function createSoakingTub(mats: WorldMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Elongated soaking tub body
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.4, 0.58, 20), mats.porcelain);
  outer.scale.set(1.75, 1, 0.92);
  outer.position.set(0, 0.29, 0);
  outer.castShadow = true;
  outer.receiveShadow = true;
  g.add(outer);
  // Floor-mounted brass tub filler
  addCyl(g, 0.018, 0.022, 0.84, 8, -0.88, 0.42, 0, mats.warmBrass, false);
  addBox(g, 0.22, 0.024, 0.024, -0.78, 0.82, 0, mats.warmBrass, false);
  return g;
}

/** Storage Shelving Rack with Bins (Building 3 Storage Room) */
export function createStorageRack(mats: WorldMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // 4 corner uprights
  for (const sx of [-0.62, 0.62]) {
    for (const sz of [-0.24, 0.24]) {
      addBox(g, 0.04, 1.95, 0.04, sx, 0.975, sz, mats.ironMetal, false);
    }
  }
  // 4 wooden shelves + storage bins
  const shelfYs = [0.22, 0.76, 1.3, 1.84];
  const binMats = [mats.fabricCream, mats.fabricNavy, mats.fabricOchre, mats.matteSlateCabinet];
  shelfYs.forEach((sy, idx) => {
    addBox(g, 1.28, 0.035, 0.5, 0, sy, 0, mats.honeyOakWood, false);
    if (idx < 3) {
      addBox(g, 0.42, 0.3, 0.38, -0.32, sy + 0.17, 0, binMats[idx % binMats.length], false);
      addBox(g, 0.38, 0.26, 0.36, 0.3, sy + 0.15, 0, binMats[(idx + 1) % binMats.length], false);
    }
  });
  return g;
}

/** Indoor Potted Plant (Ribbed ceramic planter + organic fanning arched botanical leaves) */
export function createPottedPlant(
  mats: WorldMaterialLibrary,
  scale = 1.0,
): THREE.Group {
  const g = new THREE.Group();
  // Ribbed modern planter pot with rim lip
  addCyl(g, 0.185, 0.135, 0.34, 16, 0, 0.17, 0, mats.porcelain);
  addCyl(g, 0.195, 0.195, 0.03, 16, 0, 0.34, 0, mats.porcelain, false);
  addCyl(g, 0.165, 0.165, 0.035, 12, 0, 0.33, 0, mats.darkSoil, false);

  // Graceful fanning arched foliage stems + broad fiddle-leaf/monstera style leaf blades
  const leafGeo = new THREE.SphereGeometry(0.14, 10, 8);
  const stemConfigs: Array<[number, number, number, number]> = [
    [0.0, 0.62, 0.32, 0.95],
    [1.1, 0.56, 0.44, 0.88],
    [2.2, 0.66, 0.36, 1.0],
    [3.35, 0.52, 0.48, 0.85],
    [4.45, 0.6, 0.38, 0.92],
    [5.4, 0.48, 0.52, 0.82],
    [0.65, 0.72, 0.18, 0.78],
    [3.8, 0.74, 0.2, 0.8],
  ];

  for (const [ang, height, tilt, lScale] of stemConfigs) {
    const stemGroup = new THREE.Group();
    stemGroup.position.set(0, 0.33, 0);
    stemGroup.rotation.y = ang;

    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.013, height, 6),
      mats.bark,
    );
    stem.position.set(0, height * 0.5, height * 0.16);
    stem.rotation.x = tilt;
    stemGroup.add(stem);

    const blade = new THREE.Mesh(leafGeo, mats.hedgeLeaf);
    blade.scale.set(0.75 * lScale, 0.12 * lScale, 1.48 * lScale);
    blade.position.set(0, height * 0.94, height * 0.38 + 0.06);
    blade.rotation.x = tilt * 0.85 + 0.22;
    blade.castShadow = true;
    stemGroup.add(blade);
    g.add(stemGroup);
  }

  g.scale.setScalar(scale);
  return g;
}

/** Floor Lamp with Warm Emissive Shade */
export function createFloorLamp(
  mats: WorldMaterialLibrary,
  metalMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  addCyl(g, 0.16, 0.18, 0.03, 14, 0, 0.015, 0, metalMat, false);
  addCyl(g, 0.016, 0.018, 1.48, 8, 0, 0.76, 0, metalMat, false);
  addCyl(g, 0.15, 0.22, 0.28, 14, 0, 1.56, 0, mats.interiorLampGlow, false);
  return g;
}

/** Framed Gallery Wall Artwork with recessed mat & walnut molding */
export function createWallArt(
  mats: WorldMaterialLibrary,
  canvasMat: THREE.Material,
  w = 0.95,
  h = 0.68,
): THREE.Group {
  const g = new THREE.Group();
  // Outer walnut gallery frame
  addBox(g, w, h, 0.04, 0, 0, 0, mats.walnutWood, false);
  // Crisp ivory mat board
  addBox(g, w - 0.07, h - 0.07, 0.016, 0, 0, 0.018, mats.porcelain, false);
  // Painted artwork canvas
  addBox(g, w - 0.18, h - 0.18, 0.012, 0, 0, 0.025, canvasMat, false);
  return g;
}

/** Pleated Interior Window Curtains with curtain rod & finials (framing interior windows naturally) */
export function createWindowCurtains(
  mats: WorldMaterialLibrary,
  windowWidth: number,
  curtainHeight: number,
  fabricMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const rodW = windowWidth + 0.52;
  const rodY = curtainHeight * 0.5 + 0.08;

  // Metal rod + decorative spherical finials
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, rodW, 10),
    mats.ironMetal,
  );
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, rodY, 0);
  g.add(rod);

  const finialGeo = new THREE.SphereGeometry(0.028, 10, 8);
  for (const side of [-1, 1]) {
    const f = new THREE.Mesh(finialGeo, mats.warmBrass);
    f.position.set(side * (rodW * 0.5 + 0.015), rodY, 0);
    g.add(f);

    // 4 soft vertical fabric pleats hanging on each side of the window
    const panelCenter = side * (windowWidth * 0.5 + 0.08);
    const pleatGeo = new THREE.CylinderGeometry(0.042, 0.048, curtainHeight, 10);
    for (let p = 0; p < 4; p++) {
      const px = panelCenter + (p - 1.5) * 0.068;
      const pz = (p % 2 === 0 ? 1 : -1) * 0.018;
      const pleat = new THREE.Mesh(pleatGeo, fabricMat);
      pleat.scale.set(0.85, 1, 0.65);
      pleat.position.set(px, 0, pz);
      pleat.receiveShadow = true;
      g.add(pleat);
    }
  }

  return g;
}

/** Outdoor Patio Lounge Set (2 teak armchairs + low table) */
export function createPatioLoungeSet(mats: WorldMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  const c1 = createArmchair(mats, mats.fabricCream, mats.b2WarmTimber);
  c1.position.set(-0.95, 0, 0.1);
  c1.rotation.y = 0.55;
  g.add(c1);

  const c2 = createArmchair(mats, mats.fabricCream, mats.b2WarmTimber);
  c2.position.set(0.95, 0, 0.1);
  c2.rotation.y = -0.55;
  g.add(c2);

  const table = createCoffeeTable(mats, mats.b2WarmTimber, mats.ironMetal, true);
  table.position.set(0, 0, 0.45);
  table.scale.setScalar(0.82);
  g.add(table);
  return g;
}

/** Outdoor Bistro Table + 2 Chairs (Building 3 Front Deck) */
export function createOutdoorBistroSet(mats: WorldMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  addCyl(g, 0.36, 0.36, 0.04, 16, 0, 0.72, 0, mats.b3WarmOakDeck);
  addCyl(g, 0.028, 0.028, 0.7, 8, 0, 0.35, 0, mats.ironMetal, false);
  addCyl(g, 0.22, 0.24, 0.03, 12, 0, 0.015, 0, mats.ironMetal, false);

  for (const dir of [-1, 1]) {
    const ch = new THREE.Group();
    ch.position.set(dir * 0.64, 0, 0);
    ch.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
    for (const lx of [-0.17, 0.17]) {
      for (const lz of [-0.17, 0.17]) {
        addCyl(ch, 0.014, 0.012, 0.44, 6, lx, 0.22, lz, mats.ironMetal, false);
      }
    }
    addBox(ch, 0.4, 0.04, 0.4, 0, 0.45, 0, mats.b3WarmOakDeck);
    addBox(ch, 0.4, 0.34, 0.04, 0, 0.66, -0.18, mats.b3WarmOakDeck);
    g.add(ch);
  }
  return g;
}

/** Neighborhood Timber Park Bench */
export function createParkBench(mats: WorldMaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  // Cast iron side frames
  for (const sx of [-0.68, 0.68]) {
    addBox(g, 0.06, 0.44, 0.48, sx, 0.22, 0, mats.ironMetal);
    addBox(g, 0.05, 0.44, 0.06, sx, 0.62, -0.22, mats.ironMetal);
  }
  // Slatted seat
  for (let i = 0; i < 3; i++) {
    addBox(g, 1.56, 0.04, 0.12, 0, 0.46, -0.14 + i * 0.14, mats.cedarFence);
  }
  // Slatted backrest
  for (let i = 0; i < 2; i++) {
    addBox(g, 1.56, 0.12, 0.04, 0, 0.64 + i * 0.16, -0.21, mats.cedarFence);
  }
  return g;
}
