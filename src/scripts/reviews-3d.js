/* The 3D ring of student notes on reviews.html.

   Built into site/assets/js/reviews-3d.js with:  npm install  then  npm run build:3d
   (three.js is bundled in, so only the parts used here are shipped).

   The notes are read from the visible list on the page (figure[data-note]), so the
   ring and the text version can never say different things. If WebGL is missing,
   the ring is hidden and the text list does the job on its own. */

import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, BufferGeometry,
  Float32BufferAttribute, MeshStandardMaterial, MeshLambertMaterial, ShadowMaterial,
  HemisphereLight, DirectionalLight, CanvasTexture, SRGBColorSpace, Raycaster, Vector2,
  Color, DoubleSide, FrontSide, BackSide, PCFSoftShadowMap, MathUtils, Vector3, Quaternion,
} from 'three';

const stage = document.querySelector('.rv-stage');
const figures = [...document.querySelectorAll('figure[data-note]')];

if (stage && figures.length) start();

function start() {
  const holder = stage.querySelector('.rv-canvas');
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (err) {
    stage.classList.add('rv-no-3d');
    return;
  }
  if (!renderer.getContext()) { stage.classList.add('rv-no-3d'); return; }

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const PAPERS = ['#FFFCF0', '#FFF3CC', '#FFEE9E', '#FFF7DD', '#FFE9C2'];
  const INK = '#3C2E18', BAND = '#8A4B0F', CRANE = '#FF9F1C';

  const notes = figures.map((fig, i) => {
    const q = fig.querySelector('blockquote');
    const meaning = fig.querySelector('.rv-meaning');
    return {
      text: q.textContent.trim(),
      meaning: meaning ? meaning.textContent.trim() : '',
      who: fig.querySelector('figcaption').textContent.trim(),
      paper: PAPERS[i % PAPERS.length],
      id: fig.id,
    };
  });
  const N = notes.length;

  /* ---------- renderer, scene, camera ---------- */
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  holder.appendChild(renderer.domElement);

  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 1, 0.1, 100);

  scene.add(new HemisphereLight(0xfffcf0, 0xe8d6a8, 2.3));
  const sun = new DirectionalLight(0xfff4dc, 1.35);
  sun.position.set(-4, 9, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 34 });
  sun.shadow.radius = 6;
  scene.add(sun);

  const CARD_W = 1.15, CARD_H = 1.5;
  const R = Math.max(3.4, (N * CARD_W * 1.18) / (Math.PI * 2));
  const ring = new Group();
  ring.rotation.x = 0.06;
  scene.add(ring);

  const floor = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.13, color: 0x5a3a10 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -CARD_H * 0.78;
  floor.receiveShadow = true;
  scene.add(floor);

  /* ---------- paper grain, shared by every note ---------- */
  const grain = document.createElement('canvas');
  grain.width = grain.height = 256;
  {
    const g = grain.getContext('2d');
    const img = g.createImageData(256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 34;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }

  /* ---------- drawing a note onto a canvas ---------- */
  function wrap(ctx, text, maxW) {
    const lines = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(/\s+/)) {
        const test = line ? line + ' ' + word : word;
        if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
        else line = test;
      }
      lines.push(line);
    }
    return lines;
  }

  function drawNote(note, index, W) {
    const H = Math.round(W * CARD_H / CARD_W);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const u = W / 100;                                   // one "unit" = 1% of the width

    x.fillStyle = note.paper; x.fillRect(0, 0, W, H);
    x.globalAlpha = 0.07; x.globalCompositeOperation = 'multiply';
    x.fillStyle = x.createPattern(grain, 'repeat'); x.fillRect(0, 0, W, H);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

    // the fold down the middle, and a little shade on one half
    const fold = x.createLinearGradient(W * 0.5 - 3 * u, 0, W * 0.5 + 3 * u, 0);
    fold.addColorStop(0, 'rgba(90,60,20,0)');
    fold.addColorStop(0.5, 'rgba(90,60,20,0.10)');
    fold.addColorStop(1, 'rgba(90,60,20,0)');
    x.fillStyle = fold; x.fillRect(W * 0.5 - 3 * u, 0, 6 * u, H);
    x.fillStyle = 'rgba(90,60,20,0.025)'; x.fillRect(W * 0.5, 0, W * 0.5, H);

    // edge line
    x.strokeStyle = 'rgba(138,75,15,0.22)'; x.lineWidth = Math.max(1, 0.4 * u);
    x.strokeRect(2.2 * u, 2.2 * u, W - 4.4 * u, H - 4.4 * u);

    const pad = 9 * u;
    x.textBaseline = 'alphabetic';
    x.fillStyle = BAND;
    x.font = `500 ${3.6 * u}px "Noto Sans JP", sans-serif`;
    x.fillText(`NOTE ${index + 1} OF ${N}`.split('').join(String.fromCharCode(8202)), pad, pad + 2 * u);

    x.fillStyle = CRANE;
    x.font = `400 ${22 * u}px "Hina Mincho", serif`;
    x.fillText('\u201C', pad - 2 * u, pad + 22 * u);

    // the quote: biggest size that fits the space
    const top = pad + 20 * u, whoSpace = 17 * u;
    const boxW = W - pad * 2, boxH = H - top - pad - whoSpace;
    const body = note.text + (note.meaning ? '\n' + note.meaning : '');
    let size = 9 * u, lines = [];
    for (; size > 2.4 * u; size *= 0.94) {
      x.font = `400 ${size}px "Hina Mincho", serif`;
      lines = wrap(x, body, boxW);
      if (lines.length * size * 1.42 <= boxH) break;
    }
    const meaningLines = note.meaning ? wrap(x, note.meaning, boxW).length : 0;
    lines.forEach((line, i) => {
      const isMeaning = i >= lines.length - meaningLines;
      x.font = isMeaning ? `italic 400 ${size * 0.86}px "Noto Sans JP", sans-serif` : `400 ${size}px "Hina Mincho", serif`;
      x.fillStyle = isMeaning ? BAND : INK;
      x.fillText(line, pad, top + size * (i + 1) * 1.42);
    });

    // who wrote it
    x.fillStyle = BAND;
    x.fillRect(pad, H - pad - whoSpace + 4 * u, 7 * u, 0.5 * u);
    x.font = `700 ${3.7 * u}px "Noto Sans JP", sans-serif`;
    wrap(x, note.who, boxW).slice(0, 2).forEach((line, i) => {
      x.fillText(line, pad, H - pad - whoSpace + 11 * u + i * 4.8 * u);
    });

    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return tex;
  }

  function plainPaper(paper) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 84;
    const x = c.getContext('2d');
    x.fillStyle = paper; x.fillRect(0, 0, 64, 84);
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
    return t;
  }

  /* ---------- the notes ---------- */
  function foldGeometry() {
    const g = new PlaneGeometry(CARD_W, CARD_H, 24, 1);
    g.userData.flat = g.attributes.position.array.slice();
    return g;
  }
  function setFold(g, amount) {
    const flat = g.userData.flat, pos = g.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3) {
      const nx = flat[i] / (CARD_W / 2);                 // -1 .. 1 across the note
      pos[i + 2] = amount * (Math.abs(nx) * 0.22 - 0.11 + Math.sin(nx * 1.7) * 0.02);
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  }

  const backMat = (paper) => new MeshLambertMaterial({ color: new Color(paper).multiplyScalar(0.96), side: BackSide });
  const cards = notes.map((note, i) => {
    const geo = foldGeometry();
    setFold(geo, 1);
    const small = plainPaper(note.paper);
    const front = new Mesh(geo, new MeshStandardMaterial({ map: small, roughness: 0.95, metalness: 0, side: FrontSide }));
    const back = new Mesh(geo, backMat(note.paper));
    front.castShadow = back.castShadow = true;
    const pivot = new Group();                            // sits on the ring
    const card = new Group();                             // moves out when opened
    card.add(front, back);
    pivot.add(card);
    const a = (i / N) * Math.PI * 2;
    pivot.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
    pivot.rotation.y = a;
    ring.add(pivot);
    front.userData.index = i;
    return { note, pivot, card, front, back, geo, small, angle: a, lift: 0, open: 0, dim: 1, bob: Math.random() * 6.28 };
  });

  /* ---------- paper cranes ---------- */
  function craneParts(color) {
    const mat = new MeshLambertMaterial({ color, side: DoubleSide, flatShading: true });
    const tri = (pts) => {
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(pts.flat(), 3));
      g.computeVertexNormals();
      return g;
    };
    const body = tri([
      [0.34, 0, 0], [0, 0.17, 0], [0, -0.05, 0.09],
      [0.34, 0, 0], [0, -0.05, -0.09], [0, 0.17, 0],
      [-0.34, 0, 0], [0, -0.05, 0.09], [0, 0.17, 0],
      [-0.34, 0, 0], [0, 0.17, 0], [0, -0.05, -0.09],
      // neck and head
      [0.16, 0.02, 0.025], [0.16, 0.02, -0.025], [0.62, 0.42, 0],
      [0.62, 0.42, 0], [0.6, 0.4, 0.012], [0.74, 0.33, 0],
      // tail
      [-0.16, 0.02, 0.025], [-0.16, 0.02, -0.025], [-0.64, 0.4, 0],
    ]);
    const wing = (side) => tri([[0.24, 0.12, 0], [-0.22, 0.12, 0], [-0.04, 0.16, side * 0.8]]);
    const crane = new Group();
    const b = new Mesh(body, mat);
    const l = new Mesh(wing(1), mat), r = new Mesh(wing(-1), mat);
    l.position.y = r.position.y = 0; // wings hinge along the back
    [b, l, r].forEach((m) => { m.castShadow = true; crane.add(m); });
    crane.userData.wings = [l, r];
    return crane;
  }
  const CRANE_COLOURS = ['#FFFCF0', '#FFC82E', '#FF9F1C', '#B35A00', '#FFF3CC', '#A33D16', '#FFEE9E'];
  const cranes = CRANE_COLOURS.map((col, i) => {
    const c = craneParts(col);
    c.scale.setScalar(0.55 + (i % 3) * 0.12);
    scene.add(c);
    return {
      mesh: c,
      radius: R * (0.55 + (i % 4) * 0.28),
      height: 1.1 + (i % 3) * 0.55,
      speed: (0.12 + (i % 4) * 0.03) * (i % 2 ? 1 : -1),
      phase: (i / CRANE_COLOURS.length) * Math.PI * 2,
      flap: 2.2 + (i % 3) * 0.6,
    };
  });

  /* ---------- textures: draw once the fonts are ready ---------- */
  const fontsReady = Promise.all([
    document.fonts.load('400 40px "Hina Mincho"', 'Aa“'),
    document.fonts.load('500 20px "Noto Sans JP"', 'Aa'),
    document.fonts.load('700 20px "Noto Sans JP"', 'Aa'),
  ]).catch(() => {});
  fontsReady.then(() => {
    cards.forEach((c, i) => {
      const old = c.small;
      c.small = drawNote(c.note, i, 560);
      old.dispose();
    });
    stage.classList.add('rv-ready');
  });
  let bigTex = null, bigFor = -1;

  /* ---------- state ---------- */
  let rot = 0, vel = 0, target = null;          // ring rotation (radians), speed, snap target
  let current = 0, opened = -1, dragging = false, moved = 0, lastX = 0, idle = 0;
  const step = (Math.PI * 2) / N;
  const frontIndex = () => ((Math.round(-rot / step) % N) + N) % N;

  const btnOpen = stage.querySelector('.rv-open');
  const live = stage.querySelector('.rv-live');
  const nowEl = stage.querySelector('.rv-now');

  function announce(i, full) {
    const n = notes[i];
    live.textContent = full
      ? `Note ${i + 1} of ${N}. ${n.text} ${n.meaning} ${n.who}.`
      : `Note ${i + 1} of ${N}, ${n.who}.`;
  }
  function goTo(i) {
    const k = ((i % N) + N) % N;
    // shortest way round
    const want = -k * step;
    let d = want - rot;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    target = rot + d;
    vel = 0;
    if (k !== current) { current = k; nowEl.textContent = k + 1; }
    return k;
  }
  function openNote(i) {
    const k = goTo(i);
    opened = k;
    stage.classList.add('rv-reading');
    btnOpen.textContent = 'Close this note';
    btnOpen.setAttribute('aria-expanded', 'true');
    announce(k, true);
    if (bigFor !== k) {
      if (bigTex) bigTex.dispose();
      bigTex = drawNote(notes[k], k, 1400); bigFor = k;
    }
  }
  function closeNote() {
    if (opened < 0) return;
    opened = -1;
    stage.classList.remove('rv-reading');
    btnOpen.textContent = 'Open this note';
    btnOpen.setAttribute('aria-expanded', 'false');
  }

  stage.querySelector('.rv-prev').addEventListener('click', () => { const was = opened >= 0; closeNote(); goTo(current - 1); announce(current, false); if (was) openNote(current); });
  stage.querySelector('.rv-next').addEventListener('click', () => { const was = opened >= 0; closeNote(); goTo(current + 1); announce(current, false); if (was) openNote(current); });
  btnOpen.addEventListener('click', () => (opened >= 0 ? closeNote() : openNote(current)));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && opened >= 0) { closeNote(); btnOpen.focus(); }
    if (e.key === 'ArrowLeft' && !e.target.matches('input, textarea')) { e.preventDefault(); stage.querySelector('.rv-prev').click(); }
    if (e.key === 'ArrowRight' && !e.target.matches('input, textarea')) { e.preventDefault(); stage.querySelector('.rv-next').click(); }
  });

  /* ---------- pointer: drag to turn, tap to open ---------- */
  const canvas = renderer.domElement;
  const ray = new Raycaster(), pointer = new Vector2();
  let hover = -1;
  function pick(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(cards.map((c) => c.front), false)[0];
    return hit ? hit.object.userData.index : -1;
  }
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true; moved = 0; lastX = e.clientX; target = null; idle = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastX; lastX = e.clientX; moved += Math.abs(dx);
      if (moved > 6 && opened >= 0) closeNote();
      const d = dx / canvas.clientWidth * 3.2;
      rot += d; vel = d;
    } else if (e.pointerType === 'mouse') {
      hover = pick(e);
      canvas.style.cursor = hover >= 0 ? 'pointer' : 'grab';
    }
  });
  const end = (e) => {
    if (!dragging) return;
    dragging = false;
    if (moved < 6) {
      const i = pick(e);
      if (i >= 0) (opened === i ? closeNote() : openNote(i));
      else closeNote();
    }
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('pointerleave', () => { hover = -1; });

  /* ---------- size ---------- */
  let narrow = false;
  const view = { dist: 10, reach: 4, openY: 0, tilt: 0 };
  function resize() {
    const w = holder.clientWidth, h = holder.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    narrow = w < 860;
    const t = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const a = camera.aspect;
    // wide screens: the whole ring fits, pushed to the right of the heading.
    // narrow screens: the front note and its neighbours, below the heading.
    const dist = narrow
      ? R + (CARD_W * 1.5) / (t * a)
      : Math.max((R + CARD_W * 0.7) / (t * a * 0.7), R + 4.5);
    const camY = narrow ? 1.3 : 1.35, lookY = narrow ? -0.25 : -0.45;
    camera.position.set(0, camY, dist);
    camera.lookAt(0, lookY, 0);
    camera.clearViewOffset();
    if (narrow) camera.setViewOffset(w, h, 0, -h * 0.1, w, h);
    else camera.setViewOffset(w, h, -w * 0.2, h * 0.04, w, h);
    camera.updateProjectionMatrix();
    // Where an opened note goes: a box clear of the heading and the buttons,
    // as big as fits, centred over the ring on wide screens.
    const top = narrow ? h * 0.05 : h * 0.06;
    const bottom = h - (narrow ? 96 : 112);
    let pxH = (bottom - top) * 0.96;
    const maxW = narrow ? w * 0.92 : w * 0.46;
    pxH = Math.min(pxH, (maxW * CARD_H) / CARD_W);
    const cx = narrow ? w / 2 : w * 0.7;
    const cy = (top + bottom) / 2;
    view.D = (CARD_H * h) / (2 * t * pxH);
    view.ndcX = (cx / w) * 2 - 1;
    view.ndcY = 1 - (cy / h) * 2;
  }
  // the opened note's place and turn, in its own ring slot's terms
  const ray3 = new Vector3(), fwd = new Vector3(), openPos = new Vector3(), openRot = new Quaternion(), noTurn = new Quaternion();
  function openPose(c) {
    ray3.set(view.ndcX, view.ndcY, 0.5).unproject(camera).sub(camera.position).normalize();
    camera.getWorldDirection(fwd);
    openPos.copy(camera.position).addScaledVector(ray3, view.D / ray3.dot(fwd));
    c.pivot.updateWorldMatrix(true, false);
    c.pivot.worldToLocal(openPos);
    c.pivot.getWorldQuaternion(openRot).invert().multiply(camera.quaternion);
  }
  new ResizeObserver(resize).observe(holder);
  resize();

  /* ---------- animation ---------- */
  let running = false, last = performance.now(), clock = 0;
  function frame(now) {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const still = calm.matches;
    clock += dt;

    if (!dragging) {
      if (target !== null) {
        const k = still ? 1 : 1 - Math.pow(0.0008, dt);
        rot += (target - rot) * k;
        if (Math.abs(target - rot) < 0.0005) { rot = target; target = null; }
      } else {
        rot += vel; vel *= Math.pow(0.04, dt);
        idle += dt;
        if (Math.abs(vel) < 0.0004) {
          vel = 0;
          if (!still && opened < 0 && idle > 2.5) rot -= dt * 0.07;     // slow drift when nobody is touching
        }
      }
    }
    ring.rotation.y = rot;
    const f = frontIndex();
    if (f !== current && target === null && opened < 0) { current = f; nowEl.textContent = f + 1; }

    cards.forEach((c, i) => {
      const wantOpen = i === opened ? 1 : 0;
      const wantLift = (i === hover && opened < 0) ? 1 : 0;
      const ease = still ? 1 : 1 - Math.pow(0.002, dt);
      c.open += (wantOpen - c.open) * ease;
      c.lift += (wantLift - c.lift) * ease;
      const o = c.open;
      // resting on the ring, or (when opened) flown to the reading spot facing you
      c.card.position.set(0, still ? 0 : Math.sin(clock * 0.9 + c.bob) * 0.04, c.lift * 0.18);
      if (o > 0.001) {
        openPose(c);
        c.card.position.lerp(openPos, o);
        c.card.quaternion.slerpQuaternions(noTurn, openRot, o);
      } else {
        c.card.quaternion.identity();
      }
      c.card.scale.setScalar(1 + c.lift * 0.04);
      if (Math.abs(c.geo.userData.fold - (1 - o)) > 0.002 || c.geo.userData.fold === undefined) {
        c.geo.userData.fold = 1 - o;
        setFold(c.geo, 1 - o);
      }
      // sharper picture while open
      const map = i === opened && bigFor === i && bigTex ? bigTex : c.small;
      if (c.front.material.map !== map) { c.front.material.map = map; c.front.material.needsUpdate = true; }
      // dim the others while one is open
      const dim = opened >= 0 && i !== opened ? 0.7 : 1;
      if (Math.abs(c.dim - dim) > 0.001) {
        c.dim += (dim - c.dim) * ease;
        c.front.material.color.setScalar(c.dim);
        c.back.material.color.set(c.note.paper).multiplyScalar(0.96 * c.dim);
      }
    });

    cranes.forEach((cr, i) => {
      const a = cr.phase + (still ? 0 : clock * cr.speed);
      const m = cr.mesh;
      m.position.set(Math.sin(a) * cr.radius, cr.height + (still ? 0 : Math.sin(clock * 0.8 + i) * 0.18), Math.cos(a) * cr.radius - 0.5);
      m.rotation.y = a + (cr.speed > 0 ? 0 : Math.PI);
      m.rotation.z = Math.sin(clock * 0.5 + i) * 0.08;
      const flap = still ? 0.25 : Math.sin(clock * cr.flap + i) * 0.55;
      m.userData.wings[0].rotation.x = -flap;
      m.userData.wings[1].rotation.x = flap;
      m.visible = opened < 0 || cards[opened].open < 0.5;
    });

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  function play() { if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function pause() { running = false; }

  // only animate while the ring is on screen and the tab is visible
  let onScreen = true;
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    onScreen && !document.hidden ? play() : pause();
  }).observe(stage);
  document.addEventListener('visibilitychange', () => (document.hidden || !onScreen ? pause() : play()));

  // the counter and first announcement
  nowEl.textContent = 1;
  play();
}
