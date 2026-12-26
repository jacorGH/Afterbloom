// Can a person of your size really walk or swim up to everything?
// Floods each place from its first entrance in quarter steps, with every door
// open, then lists whatever the flood can't get close enough to use.
(place) => {
  const g = window.afterbloom;
  g.enter(place);
  const w = g.world;
  const out = [];
  for (const d of w.things) {
    if (d.kind !== 'door') continue;
    d.locked = false;
    d.stay = true;
    d.open = 1;
    d.update();
  }
  // walls that BREAK, or a firepot, brings down
  for (const t of w.things) {
    if (t.kind !== 'crack') continue;
    t.gone = true;
    t.update();
  }
  const Q = 4;
  const cols = w.W * Q;
  const rows = w.H * Q;
  const seen = new Uint8Array(cols * rows);
  const e = Object.values(w.entries)[0];
  const list = [[Math.round(e.x * Q), Math.round(e.z * Q)]];
  while (list.length) {
    const [x, z] = list.pop();
    if (x < 0 || z < 0 || x >= cols || z >= rows || seen[z * cols + x]) continue;
    if (!w.free(x / Q, z / Q, 0.34, { swims: true })) continue;
    seen[z * cols + x] = 1;
    const y = w.at(x / Q, z / Q);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (Math.abs(w.at((x + dx) / Q, (z + dz) / Q) - y) < 0.4) list.push([x + dx, z + dz]);
    }
  }
  const near = (t, r, look) => {
    for (let z = Math.floor((t.z - r) * Q); z <= (t.z + r) * Q; z++) {
      for (let x = Math.floor((t.x - r) * Q); x <= (t.x + r) * Q; x++) {
        if (x < 0 || z < 0 || x >= cols || z >= rows || !seen[z * cols + x]) continue;
        const px = x / Q;
        const pz = z / Q;
        const d = Math.hypot(px - t.x, pz - t.z);
        if (d > r) continue;
        if (!look || d <= 1) return true;
        const k = Math.min(1, Math.max(0, (d - 0.85) / d));
        if (w.sees(px, pz, px + (t.x - px) * k, pz + (t.z - pz) * k)) return true;
      }
    }
    return false;
  };
  for (const t of w.things) {
    if (t.kind === 'door' || t.r <= 0 || t.y > w.at(t.x, t.z) + 1) continue; // roofs: the robot climbs those itself
    if (!near(t, t.r, true)) out.push(`${t.kind} ${t.id || t.label || ''} at ${t.x.toFixed(1)}, ${t.z.toFixed(1)}`);
  }
  for (const s of w.spawns) {
    if (s.type === 'eye' || s.high) continue;
    if (!near(s, 1)) out.push(`${s.type} at ${s.x}, ${s.z}`);
    if (!w.free(s.x, s.z, 0.3, { swims: s.type === 'crab' })) out.push(`${s.type} stands inside something at ${s.x}, ${s.z}`);
    for (const [x, z] of s.walk || []) if (!near({ x, z }, 0.8)) out.push(`${s.type} walks to ${x}, ${z}, out of reach`);
  }
  for (const [k, p] of Object.entries(w.entries)) if (p.y === undefined && !near(p, 0.8)) out.push(`entrance ${k}`);
  // doorways must have a clear cell on both sides, or nobody finds the way through
  for (const d of w.things) {
    if (d.kind !== 'door') continue;
    for (const s of [-1, 1]) {
      const x = Math.floor(d.x + (d.side ? s : 0));
      const z = Math.floor(d.z + (d.side ? 0 : s));
      if (w.blocked(x, z)) out.push(`doorway ${d.id || d.tex} blocked at ${x}, ${z}`);
    }
  }
  return out;
}
