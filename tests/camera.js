// Does the camera ever end up inside a hill, or behind one? Puts you on every
// spot you can stand on and looks along the lines of sight, then runs you across
// the land in all directions to see that the camera keeps up.
(place) => {
  const g = window.afterbloom;
  g.enter(place);
  const w = g.world;
  const h = g.hero;
  const e0 = Object.values(w.entries)[0];
  // every whole step you can walk to
  const seen = new Set();
  const list = [[Math.round(e0.x), Math.round(e0.z)]];
  const spots = [];
  while (list.length) {
    const [x, z] = list.pop();
    const k = `${x},${z}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const p = w.findFree(x + 0.01, z + 0.01, 0.34);
    if (!w.free(p.x, p.z, 0.33) || Math.hypot(p.x - x, p.z - z) > 0.8) continue;
    spots.push(p);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (Math.abs(w.at(x + dx, z + dz) - w.at(x, z)) < 1.3) list.push([x + dx, z + dz]);
    }
  }
  const out = [];
  let worst = 99;
  for (const p of spots) {
    h.x = p.x;
    h.z = p.z;
    h.y = w.at(p.x, p.z);
    h.moved = 0;
    for (let i = 0; i < 3; i++) g.moveCamera(30);
    const R = g.R;
    R.matrices();
    const c = R.cam;
    const [ex, ey, ez] = R.eye;
    const half = 1 / R.proj[5];
    const aspect = R.w / R.h;
    // straight at you, then along the bottom of the screen
    let near = 99;
    for (const [nx, ny] of [[0, null], [0, -1], [-1, -1], [1, -1], [0, -0.5]]) {
      let d;
      if (ny === null) d = [p.x - ex, h.y + 0.7 - ey, p.z - ez];
      else {
        const u = (ny + c.shiftY) * half;
        const r = nx * half * aspect;
        d = [r, -Math.sin(c.pitch) + u * Math.cos(c.pitch), -Math.cos(c.pitch) - u * Math.sin(c.pitch)];
      }
      const l = Math.hypot(...d);
      const far = ny === null ? l - 0.8 : 9;
      for (let t = 0; t < far; t += 0.4) {
        const k = t / l;
        const gy = w.at(ex + d[0] * k, ez + d[2] * k);
        if (ey + d[1] * k < gy + 0.15) {
          near = Math.min(near, t);
          break;
        }
      }
    }
    worst = Math.min(worst, near);
    if (near < 5) out.push(`${p.x.toFixed(0)}, ${p.z.toFixed(0)}: a hill ${near.toFixed(1)} steps in front of the camera`);
  }
  // on the run, 30 pictures a second, straight across whatever is there
  const run = (x, z, dx, dz) => {
    h.x = x;
    h.z = z;
    h.y = w.at(x, z);
    g.moveCamera(30);
    g.moveCamera(30);
    while (h.x > 1 && h.z > 1 && h.x < w.W - 1 && h.z < w.H - 1) {
      h.x += dx * (5.2 / 30);
      h.z += dz * (5.2 / 30);
      h.y = w.at(h.x, h.z);
      g.moveCamera(1 / 30);
      g.R.matrices();
      const [ex, ey, ez] = g.R.eye;
      const over = ey - w.at(ex, ez);
      if (over < 1) {
        out.push(`${h.x.toFixed(0)}, ${h.z.toFixed(0)}: running, the camera is ${over.toFixed(1)} above the ground`);
        return;
      }
    }
  };
  if (w.outdoors) {
    for (let x = 3; x < w.W; x += 4) {
      run(x, 1.1, 0, 1);
      run(x, w.H - 1.1, 0, -1);
    }
    for (let z = 3; z < w.H; z += 4) {
      run(1.1, z, 1, 0);
      run(w.W - 1.1, z, -1, 0);
    }
  }
  return { spots: spots.length, worst, out };
}
