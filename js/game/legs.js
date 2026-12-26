// How you get around: jumping, climbing, gliding, swimming and landing.
// Nothing in the world is off limits. If you can see it, you can stand on it.
import { MOVE } from '../config.js';
import { clamp, ease, lerp } from '../engine/math.js';

const NOTHING = -Infinity;

export class Legs {
  constructor(hero) {
    this.h = hero;
    this.g = hero.g;
    this.reset();
  }

  reset() {
    this.vx = 0; // speed over the ground
    this.vz = 0;
    this.offT = 0; // seconds off the ground
    this.asked = 0; // a jump was asked for a moment ago
    this.jumped = false;
    this.again = false; // the second jump is used up
    this.dashed = false; // so is the dash in the air
    this.grip = null; // the wall you're climbing { dx, dz }
    this.pull = null; // going over an edge
    this.gliding = false;
    this.dropping = false; // a drop strike on its way down
    this.runT = 0;
    this.pressT = 0;
    this.wet = false;
  }

  get level() {
    return this.g.skill('legs');
  }

  get power() {
    return MOVE.jump * (1 + (this.level - 1) * MOVE.perLeg);
  }

  // how far below your feet the ground is
  get height() {
    return this.h.y - this.g.world.floor(this.h.x, this.h.z, this.h.y);
  }

  get swimming() {
    return this.wet && !this.h.air;
  }

  // ------------------------------------------------------------- every frame
  update(dt, input, pace) {
    const h = this.h;
    this.offT = h.air ? this.offT + dt : 0;
    this.asked -= dt;
    if (input.hit('jump')) this.asked = MOVE.early;
    if (this.pull) {
      this.over(dt);
      return;
    }
    if (this.asked > 0 && this.jump(input)) this.asked = 0;
    if (this.dropping) {
      this.gliding = false;
      return;
    }
    if (this.grip) this.climb(dt, input);
    else if (h.air) this.fly(dt, input, pace);
    else this.walk(dt, input, pace);
  }

  // while you talk, aim or look at a menu
  idle(dt) {
    const h = this.h;
    this.vx = ease(this.vx, 0, 3, dt);
    this.vz = ease(this.vz, 0, 3, dt);
    if (this.pull) this.over(dt);
    else if (this.grip) h.vy = MOVE.gravity * dt;
    else if (this.gliding) h.vy = -MOVE.glide + MOVE.gravity * dt;
    else if (h.air) this.g.world.move(h, this.vx * dt, this.vz * dt);
  }

  // ------------------------------------------------------------- on the ground, or in the water
  walk(dt, input, pace) {
    const h = this.h;
    const g = this.g;
    const wet = g.world.deepAt(h.x, h.z) && h.y < -0.8;
    if (wet !== this.wet) this.splash(wet);
    if (wet) {
      pace = Math.min(pace, MOVE.swim * h.outfit.speed);
      g.practice('legs', dt * 0.5);
    }
    this.gliding = false;
    this.jumped = this.again = this.dashed = false;
    this.vx = input.x * pace;
    this.vz = input.z * pace;
    if (!pace) {
      this.pressT = 0;
      h.moved = 0;
      return;
    }
    const was = { x: h.x, z: h.z };
    const hit = g.world.move(h, this.vx * dt, this.vz * dt);
    const went = Math.hypot(h.x - was.x, h.z - was.z);
    h.moved = went / Math.max(dt, 0.001);
    if (h.air) return; // ran off an edge
    // running at something low: over it, no button needed
    const stopped = hit && went < pace * dt * 0.55 && input.push > 0.75 && !h.sneaking && !h.acting;
    this.pressT = stopped ? this.pressT + dt : 0;
    if (this.pressT > 0.45 && g.world.outdoors) g.tips.show('climb');
    if (this.pressT < 0.09 || !g.world.outdoors) return;
    const top = this.topAhead(input.x, input.z);
    const up = top - h.y;
    if (top === NOTHING || up > MOVE.hop || g.world.indoorsAt(h.x, h.z, h.y)) return;
    this.pressT = 0;
    this.leave(Math.sqrt(2 * MOVE.gravity * (up + 0.4)));
    this.jumped = true;
  }

  splash(wet) {
    const h = this.h;
    const g = this.g;
    this.wet = wet;
    if (!wet) return;
    if (h.sneaking) h.setSneak(false);
    g.fx.splash(h.x, h.z, 1);
    g.sound.play('splash', { gap: 0.4 });
    g.tips.show('swim');
  }

  // the top of whatever blocks the way in this direction
  topAhead(dx, dz, far = 0.26) {
    const h = this.h;
    const w = this.g.world;
    const top = w.wall(h.x + dx * far, h.z + dz * far, h.r, h.y, true);
    this.facing = w.blocker; // the round thing in the way, if it is one
    // a slope too steep to walk is a wall as well
    const land = w.at(h.x + dx * (h.r + 0.5), h.z + dz * (h.r + 0.5));
    if (land < h.y + 0.35 || land < top) return top;
    this.facing = null;
    return land;
  }

  // ------------------------------------------------------------- jumping
  jump(input) {
    const h = this.h;
    const g = this.g;
    if (h.dead) return false;
    if (this.grip) {
      this.kick(input);
      return true;
    }
    const late = h.air && !this.jumped && this.offT < MOVE.late;
    if (h.air && !late) {
      // once more in mid-air: with Second Wind, and once again if Wing is with you
      const own = g.has('secondwind') ? 1 : 0;
      const wing = g.friends.some((f) => f.id === 'wing' && !f.down) ? 1 : 0;
      this.again = +this.again || 0;
      if (this.again >= own + wing || this.dropping) return false;
      this.again++;
      const lifted = this.again > own;
      g.fx.ringAt(h.x, h.y, h.z, lifted ? [0.75, 0.5, 1] : [0.6, 0.95, 1], 0.3, 1.3, 0.3);
      if (lifted) this.lifted = 0.5;
    }
    h.acting = null;
    h.clip = null;
    h.closeCall = false;
    this.gliding = false;
    // straight out of the water, or off a wall you're leaning on
    this.leave(this.power * (this.wet ? 0.92 : 1) * (h.sneaking ? 0.92 : 1));
    this.wet = false;
    this.jumped = true;
    g.sound.play('jump', { vol: h.sneaking ? 0.3 : 0.7 });
    if (!h.sneaking) g.fx.dust(h.x, h.y, h.z, 3);
    g.practice('legs', 0.7);
    return true;
  }

  leave(vy) {
    const h = this.h;
    h.air = true;
    h.vy = vy;
    h.fellFrom = h.y;
    this.offT = 0;
    h.squash = 1.18;
  }

  // off a wall: away from it with the stick pulled back, or further up it
  kick(input) {
    const h = this.h;
    const c = this.grip;
    const push = input.push > 0.2 ? input.x * c.dx + input.z * c.dz : 0;
    this.grip = null;
    this.leave(this.power * (push < -0.2 ? 0.95 : 0.8));
    this.jumped = true;
    if (push < -0.2) {
      this.vx = input.x * 7;
      this.vz = input.z * 7;
    }
    this.g.sound.play('jump', { vol: 0.6, rate: 1.1 });
    this.g.fx.dust(h.x, h.y + 0.3, h.z, 3);
  }

  // ------------------------------------------------------------- in the air
  fly(dt, input, pace) {
    const h = this.h;
    const g = this.g;
    const w = g.world;
    // a short tap is a small hop
    if (this.jumped && h.vy > 2 && !input.isHeld('jump') && this.offT > 0.05 && !this.cutShort) {
      this.cutShort = true;
      h.vy *= MOVE.cut;
    }
    if (this.offT < 0.04) this.cutShort = false;
    this.wind(dt, input);
    const speed = this.gliding ? MOVE.glideSpeed * (g.has('windborne') ? 1.25 : 1) : Math.max(pace, input.push ? 4.4 : 0);
    if (input.push) {
      this.vx = ease(this.vx, input.x * speed, this.gliding ? 3 : MOVE.steer, dt);
      this.vz = ease(this.vz, input.z * speed, this.gliding ? 3 : MOVE.steer, dt);
    } else {
      this.vx = ease(this.vx, 0, 1.4, dt);
      this.vz = ease(this.vz, 0, 1.4, dt);
    }
    const hit = w.move(h, this.vx * dt, this.vz * dt);
    h.moved = Math.hypot(this.vx, this.vz);
    // under a roof, mind your head
    const lid = w.lid(h.x, h.z, h.y);
    if (h.vy > 0 && h.y + 1.35 > lid) h.vy = 0;
    if (hit && input.push > 0.3 && h.vy < 7) this.grab(input.x, input.z);
  }

  // hold jump on the way down and Toggle catches you
  wind(dt, input) {
    const h = this.h;
    const g = this.g;
    const can = g.canGlide() && !this.dropping;
    const held = input.isHeld('jump') && this.offT > 0.22;
    const was = this.gliding;
    if (!can || !held) this.gliding = false;
    else if (h.vy < 0.5 && (was || this.height > 0.9)) this.gliding = true;
    if (!this.gliding) return;
    if (!was) {
      g.sound.play('chirp1', { vol: 0.6, gap: 0.5 });
      g.sound.play('rotor', { vol: 0.6, gap: 0.4 });
      g.tips.show('glide');
    }
    const lift = g.world.drafts.find((d) => Math.hypot(d.x - h.x, d.z - h.z) < d.r && h.y < d.top);
    if (lift) h.vy = ease(h.vy, MOVE.updraft, 5, dt);
    else h.vy = ease(h.vy, -MOVE.glide * (g.has('windborne') ? 0.5 : 1), 9, dt);
    h.vy += MOVE.gravity * dt; // cancels the fall that follows
    h.fellFrom = h.y;
    this.rotorT = (this.rotorT || 0) - dt;
    if (this.rotorT < 0) {
      this.rotorT = 0.42;
      g.sound.play('rotor', { vol: 0.35 });
      g.practice('legs', 0.25);
    }
  }

  // ------------------------------------------------------------- climbing
  // takes hold of whatever you're pushing against
  grab(dx, dz) {
    const h = this.h;
    const w = this.g.world;
    const top = this.topAhead(dx, dz);
    if (top === NOTHING || top === Infinity || w.indoorsAt(h.x, h.z, h.y)) return;
    const o = this.facing;
    if (o) {
      const l = Math.hypot(o.x - h.x, o.z - h.z) || 1;
      const ux = (o.x - h.x) / l;
      const uz = (o.z - h.z) / l;
      // thin things only when you head straight for them, so a tree never snags you in passing
      if (o.r < 0.7 && ux * dx + uz * dz < 0.8) return;
      this.grip = { dx: ux, dz: uz, o };
    } else {
      // square up to the wall
      const side = Math.abs(dx) > Math.abs(dz);
      const flat = side ? { dx: Math.sign(dx), dz: 0 } : { dx: 0, dz: Math.sign(dz) };
      this.grip = this.topAhead(flat.dx, flat.dz) === NOTHING ? { dx, dz } : flat;
    }
    this.gliding = false;
    this.again = this.dashed = false;
    this.vx = this.vz = 0;
    h.vy = Math.max(0, Math.min(h.vy, 5));
    h.acting = null;
    this.g.tips.show('climb');
  }

  climb(dt, input) {
    const h = this.h;
    const g = this.g;
    const w = g.world;
    const c = this.grip;
    const push = input.push > 0.2 ? input.x * c.dx + input.z * c.dz : 0;
    if (push < -0.35) {
      this.letGo();
      return;
    }
    const top = this.topAhead(c.dx, c.dz);
    if (top === NOTHING) {
      // nothing left to hold: up and over, or off the side
      if (!this.reachOver(h.y + 0.5)) this.letGo();
      return;
    }
    if (top - h.y < MOVE.reach && this.reachOver(top)) return;
    // hold still by letting go of the stick
    const want = push > 0.15 ? MOVE.climb * (1 + (this.level - 1) * 0.04) : 0;
    h.vy = want + MOVE.gravity * dt; // the fall that follows takes this away again
    h.air = true;
    h.fellFrom = h.y;
    // sideways along the wall, and in toward it wherever it leans away
    const sx = input.push > 0.2 && !c.o ? input.x - c.dx * push : 0;
    const sz = input.push > 0.2 && !c.o ? input.z - c.dz * push : 0;
    if (Math.hypot(sx, sz) > 0.3) w.move(h, sx * 2.8 * dt, sz * 2.8 * dt);
    const nx = h.x + c.dx * 3 * dt;
    const nz = h.z + c.dz * 3 * dt;
    if (want && w.canStep(h, nx, nz, h.r, h.moveOpt)) {
      h.x = nx;
      h.z = nz;
    }
    h.moved = want;
    h.dir = { x: c.dx, z: c.dz };
    if (Math.abs(c.dx) > 0.3) h.face = c.dx > 0 ? 1 : -1;
    else if (Math.abs(sx) > 0.3) h.face = sx > 0 ? 1 : -1;
    if (want) {
      g.practice('legs', dt * 1.6);
      this.gripT = (this.gripT || 0) - dt;
      if (this.gripT < 0) {
        this.gripT = 0.17;
        g.sound.play(Math.random() < 0.5 ? 'step1' : 'step2', { vol: 0.5, rate: 1.2 });
        g.fx.dust(h.x, h.y, h.z + 0.1, 1);
      }
    }
  }

  letGo() {
    this.grip = null;
    this.h.vy = Math.min(this.h.vy, 0);
    this.h.fellFrom = this.h.y;
  }

  // is there room to stand on top of this wall? then go
  reachOver(top) {
    const h = this.h;
    const w = this.g.world;
    const c = this.grip;
    const mid = c.o ? Math.hypot(c.o.x - h.x, c.o.z - h.z) : 0;
    const far = c.o ? Math.max(h.r + 0.3, mid - c.o.r * 0.4) : h.r + 0.42;
    for (const k of c.o ? [mid, far] : [far, far + 0.35, far - 0.25]) {
      const x = h.x + c.dx * k;
      const z = h.z + c.dz * k;
      const y = w.floor(x, z, top + 0.55);
      if (y < h.y - 0.3 || y > top + 1.1) continue;
      if (w.wall(x, z, h.r * 0.6, y, true) !== NOTHING) continue;
      this.pull = { t: 0, x0: h.x, y0: h.y, z0: h.z, x1: x, y1: y, z1: z };
      this.grip = null;
      return true;
    }
    return false;
  }

  // first up, then forward
  over(dt) {
    const h = this.h;
    const p = this.pull;
    p.t += dt / 0.2;
    const k = clamp(p.t, 0, 1);
    h.y = lerp(p.y0, p.y1 + 0.12, Math.min(1, k * 1.7));
    const f = clamp((k - 0.35) / 0.65, 0, 1);
    h.x = lerp(p.x0, p.x1, f);
    h.z = lerp(p.z0, p.z1, f);
    h.vy = MOVE.gravity * dt;
    h.air = true;
    if (k < 1) return;
    h.y = p.y1;
    h.vy = 0;
    h.air = false;
    h.fellFrom = undefined;
    this.pull = null;
    this.jumped = this.again = this.dashed = false;
    this.g.fx.dust(h.x, h.y, h.z, 2);
    this.g.sound.play('step1', { vol: 0.7 });
  }

  // ------------------------------------------------------------- coming down
  landed(speed, fell, under) {
    const h = this.h;
    const g = this.g;
    const w = g.world;
    const dropped = this.dropping;
    this.grip = null;
    this.gliding = false;
    this.dropping = false;
    this.jumped = this.again = this.dashed = false;
    if (w.deepAt(h.x, h.z) && h.y < -0.8) {
      this.wet = true;
      if (speed > 4) {
        g.fx.splash(h.x, h.z, speed / 9);
        g.sound.play('splash', { vol: clamp(speed / 14, 0.4, 1) });
      }
      g.tips.show('swim');
      return;
    }
    this.wet = false;
    if (under && under.bounce && !dropped) {
      this.leave(MOVE.bounce * under.bounce);
      this.jumped = true;
      this.cutShort = true;
      h.squash = 0.6;
      g.sound.play('boing');
      g.fx.dust(h.x, h.y, h.z, 4);
      g.tips.show('bounce');
      under.hit?.(g);
      return;
    }
    if (dropped) {
      h.dropLand(fell);
      return;
    }
    if (speed < 7) return;
    const hard = clamp((speed - 7) / 14, 0, 1);
    h.squash = 0.84 - hard * 0.22;
    g.fx.dust(h.x, h.y, h.z, 2 + Math.round(hard * 7));
    if (h.sneaking || g.has('softsoles')) return;
    g.sound.play(hard > 0.35 ? 'thud' : 'step2', { vol: 0.4 + hard * 0.5 });
    g.noise(h.x, h.z, 2.5 + hard * 5, 0.3 + hard * 0.4);
    if (hard > 0.5) g.shake(0.1 + hard * 0.12);
  }
}
