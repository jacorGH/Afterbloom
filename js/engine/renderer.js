// Draws the world: ground and walls, sprites, shadows, glow, haze and sky.
// Grew out of Quill and Bone's HD-2D renderer. Plain WebGL2, no libraries.
import { compile, textureFromImage, textureFromData, colorTarget, shadowTarget, dropTarget } from './gl.js';
import { perspective, lookAt, ortho, mul, project, clamp, norm } from './math.js';
import { PX } from './atlas.js';
import * as S from './shaders.js';

const MAX_LAMPS = S.LAMPS;
export const MESH_FLOATS = 11;
const SPRITE_FLOATS = 15;

export class SpriteBatch {
  constructor(gl, room, usage = gl.DYNAMIC_DRAW) {
    this.gl = gl;
    this.room = room;
    this.f = new Float32Array(room * 4 * SPRITE_FLOATS);
    this.n = 0;
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    this.vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, this.f.byteLength, usage);
    let at = 0;
    [3, 2, 2, 4, 4].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, SPRITE_FLOATS * 4, at);
      at += size * 4;
    });
    const idx = new Uint32Array(room * 6);
    for (let i = 0; i < room; i++) {
      const b = i * 4;
      idx.set([b, b + 1, b + 2, b, b + 2, b + 3], i * 6);
    }
    this.ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  clear() {
    this.n = 0;
  }

  // o: s size, flip, rot, col [r,g,b,a], flash, flat, em shine, noShadow, w and h to stretch
  push(fr, x, y, z, o = NONE) {
    if (!fr || this.n >= this.room) return;
    const s = (o.s ?? 1) / PX;
    const sx = o.w ? o.w / fr.w : s;
    const sy = (o.h ? o.h / fr.h : s) * (o.sy || 1);
    let l = fr.left * sx;
    let r = l + fr.w * sx;
    const t = -fr.top * sy;
    const b = t - fr.h * sy;
    let u0 = fr.u0;
    let u1 = fr.u1;
    if (o.flip) {
      const keep = l;
      l = -r;
      r = -keep;
      u0 = fr.u1;
      u1 = fr.u0;
    }
    const c = o.col || WHITE;
    const flash = o.flash || 0;
    const flat = o.flat ? 1 : 0;
    const em = o.em || 0;
    const bits = (o.noShadow ? 1 : 0) + (fr.sheet ? 2 : 0);
    const F = this.f;
    let k = this.n * 4 * SPRITE_FLOATS;
    let cs = 1;
    let sn = 0;
    if (o.rot) {
      cs = Math.cos(o.rot);
      sn = Math.sin(o.rot);
    }
    for (let i = 0; i < 4; i++) {
      const cx = i === 0 || i === 3 ? l : r;
      const cy = i < 2 ? b : t;
      F[k] = x;
      F[k + 1] = y;
      F[k + 2] = z;
      F[k + 3] = cx * cs - cy * sn;
      F[k + 4] = cx * sn + cy * cs;
      F[k + 5] = i === 0 || i === 3 ? u0 : u1;
      F[k + 6] = i < 2 ? fr.v1 : fr.v0;
      F[k + 7] = c[0];
      F[k + 8] = c[1];
      F[k + 9] = c[2];
      F[k + 10] = c[3];
      F[k + 11] = flash;
      F[k + 12] = flat;
      F[k + 13] = em;
      F[k + 14] = bits;
      k += SPRITE_FLOATS;
    }
    this.n++;
  }

  // shows or hides one sprite of a batch that never moves
  part(n, on) {
    const gl = this.gl;
    const size = 4 * SPRITE_FLOATS;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, n * size * 4, on ? this.f : NO_SPRITE, on ? n * size : 0, size);
  }

  upload() {
    if (!this.n) return;
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.f, 0, this.n * 4 * SPRITE_FLOATS);
  }

  draw() {
    if (!this.n) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.n * 6, gl.UNSIGNED_INT, 0);
  }
}
const NONE = {};
const WHITE = [1, 1, 1, 1];
const NO_SPRITE = new Float32Array(4 * SPRITE_FLOATS);

class Mesh {
  constructor(gl) {
    this.gl = gl;
    this.count = 0;
    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    this.ibo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    let at = 0;
    [3, 3, 2, 3].forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, MESH_FLOATS * 4, at);
      at += size * 4;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bindVertexArray(null);
  }

  fill({ verts, idx }, usage) {
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, verts, usage);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, usage);
    gl.bindVertexArray(null);
    this.count = idx.length;
    this.idx = idx;
  }

  // shows or hides the triangles from index a to index b
  part(a, b, on) {
    if (b <= a) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, a * 4, on ? this.idx.subarray(a, b) : new Uint32Array(b - a));
    gl.bindVertexArray(null);
  }

  draw() {
    if (!this.count) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
  }
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('This phone or browser has no WebGL2.');
    this.gl = gl;
    this.pWorld = compile(gl, S.WORLD_VS, S.WORLD_FS, 'world');
    this.pSprite = compile(gl, S.SPRITE_VS, S.SPRITE_FS, 'sprite');
    this.pDepth = compile(gl, S.DEPTH_VS, S.DEPTH_FS, 'depth');
    this.pDown = compile(gl, S.FULL_VS, S.DOWN_FS, 'down');
    this.pBlur = compile(gl, S.FULL_VS, S.BLUR_FS, 'blur');
    this.pBright = compile(gl, S.FULL_VS, S.BRIGHT_FS, 'bright');
    this.pFinal = compile(gl, S.FULL_VS, S.FINAL_FS, 'final');
    this.noShadow = shadowTarget(gl, 1);
    this.empty = gl.createVertexArray();
    this.quality = { scale: 1, shadow: 1024, dof: true, bloom: true };
    this.lampPos = new Float32Array(MAX_LAMPS * 4);
    this.lampCol = new Float32Array(MAX_LAMPS * 4);
    this.lampCount = 0;
    this.cut = new SpriteBatch(gl, 3000); // solid sprites
    this.mist = new SpriteBatch(gl, 1200); // see-through ones
    this.glow = new SpriteBatch(gl, 2200); // light
    this.still = new SpriteBatch(gl, 9000, gl.STATIC_DRAW); // scenery that never moves
    this.ghost = new SpriteBatch(gl, 8); // you, showing through a hill in the way
    this.ground = new Mesh(gl);
    this.built = new Mesh(gl);
    this.moving = new Mesh(gl);
    this.post = { fade: 1, flash: [1, 1, 1, 0], tint: [1, 1, 1], sat: 1.06, aim: 0, hurt: 0 };
    this.env = {
      sunDir: norm([-0.55, -1, -0.5]),
      amb: [0.46, 0.43, 0.58],
      sun: [0.86, 0.68, 0.5],
      fog: [0.6, 0.52, 0.76],
      fogFrom: 12,
      fogTo: 46,
      sky: [1, 1, 1],
      void: [0.03, 0.025, 0.06],
      outdoors: true,
    };
    this.cam = { x: 0, y: 0, z: 0, dist: 16, pitch: 0.62, fov: 0.6, shiftY: 0 };
    this.bend = { after: 4, k: 0.005 };
    this.roof = { id: 0, fade: 0 };
    this.plain = 0.7;
    this.noise = textureFromData(gl, 64, 64, noiseData(), true, true);
    this.time = 0;
    this.resize();
  }

  setArt(images) {
    const gl = this.gl;
    this.tileTex = textureFromImage(gl, images.tiles);
    this.propTex = textureFromImage(gl, images.props);
    this.unitTex = textureFromImage(gl, images.units);
    this.skyTex = textureFromImage(gl, images.sky, true);
    this.skyName = 'tower';
  }

  setWorld(w) {
    const gl = this.gl;
    this.ground.fill(w.groundMesh, gl.STATIC_DRAW);
    this.built.fill(w.builtMesh, gl.STATIC_DRAW);
    if (this.mapTex) gl.deleteTexture(this.mapTex);
    this.mapTex = textureFromData(gl, w.map.w, w.map.h, w.map.data);
    this.mapO = [w.map.x, w.map.z, w.map.w, w.map.h];
    this.cliff = w.cliffTile;
    this.plain = w.def.plain ?? 0.7; // how high the open country lies
    this.still.clear();
    w.drawStill(this.still);
    this.still.upload();
  }

  // another painting behind the world. the old one stays up until the new one is here
  setSky(name) {
    if (this.skyName === name) return;
    this.skyName = name;
    const im = new Image();
    im.onload = () => {
      if (this.skyName !== name) return;
      this.gl.deleteTexture(this.skyTex);
      this.skyTex = textureFromImage(this.gl, im, true);
    };
    im.src = `./assets/scenes/${name}.webp`;
  }

  // something was smashed, or somebody put it back
  showPiece(p, on) {
    this.built.part(p.mesh[0], p.mesh[1], on);
    for (const d of p.decor) this.showSprite(d, on);
  }

  showSprite(d, on) {
    if (d.slot !== undefined) this.still.part(d.slot, on);
  }

  setMoving(mesh) {
    this.moving.fill(mesh, this.gl.DYNAMIC_DRAW);
  }

  resize() {
    const gl = this.gl;
    const q = this.quality;
    const sharp = Math.min(window.devicePixelRatio || 1, 2) * q.scale;
    const w = Math.max(2, Math.floor(this.canvas.clientWidth * sharp));
    const h = Math.max(2, Math.floor(this.canvas.clientHeight * sharp));
    if (this.w === w && this.h === h && this.shadow && this.shadow.size === (q.shadow || 1)) return;
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    for (const t of [this.scene, this.half, this.half2, this.q1, this.q2]) dropTarget(gl, t);
    this.scene = colorTarget(gl, w, h, true);
    const at = (d) => colorTarget(gl, Math.max(1, Math.floor(w / d)), Math.max(1, Math.floor(h / d)));
    this.half = at(2);
    this.half2 = at(2);
    this.q1 = at(4);
    this.q2 = at(4);
    if (!this.shadow || this.shadow.size !== (q.shadow || 1)) {
      dropTarget(gl, this.shadow);
      this.shadow = shadowTarget(gl, q.shadow || 1);
    }
  }

  // list of { x, y, z, rad, r, g, b, i }
  setLamps(list) {
    this.lampCount = Math.min(list.length, MAX_LAMPS);
    for (let i = 0; i < this.lampCount; i++) {
      const l = list[i];
      this.lampPos.set([l.x, l.y, l.z, l.rad], i * 4);
      this.lampCol.set([l.r, l.g, l.b, l.i], i * 4);
    }
  }

  matrices() {
    const c = this.cam;
    const aspect = this.w / this.h;
    let fovy = c.fov;
    if (aspect < 1) {
      fovy = 2 * Math.atan(Math.tan(c.fov / 2) * Math.min(1.75, 1 / aspect) * 0.95);
    }
    const back = Math.cos(c.pitch) * c.dist;
    this.eye = [c.x, c.y + Math.sin(c.pitch) * c.dist, c.z + back];
    this.right = [1, 0, 0];
    const lean = Math.tan(c.pitch) * 0.72; // sprites lean back to face the camera
    this.up = norm([0, 1, -lean]);
    this.lift = (Math.cos(c.pitch) + lean * Math.sin(c.pitch)) / Math.hypot(1, lean) / Math.cos(c.pitch);
    this.near = 2;
    this.far = 110;
    this.view = lookAt(...this.eye, c.x, c.y, c.z);
    this.proj = perspective(fovy, aspect, this.near, this.far);
    this.proj[9] = c.shiftY; // slides the picture up or down without tilting
    this.vp = mul(this.proj, this.view);
    this.bendK = this.env.outdoors ? this.bend.k : 0;
    // the sun's own camera, snapped to its pixels so shadows don't crawl
    const s = this.env.sunDir;
    const reach = aspect < 1 ? 17 : 21;
    const lv = lookAt(-s[0] * 100, -s[1] * 100, -s[2] * 100, 0, 0, 0, 0, 0, -1);
    const cz0 = c.z - 3;
    const at = (r) => lv[r] * c.x + lv[4 + r] * c.y + lv[8 + r] * cz0 + lv[12 + r];
    const texel = (reach * 2) / this.shadow.size;
    const sx = Math.round(at(0) / texel) * texel;
    const sy = Math.round(at(1) / texel) * texel;
    const cz = at(2);
    this.lightVP = mul(ortho(sx - reach, sx + reach, sy - reach, sy + reach, -cz - 45, -cz + 45), lv);
    // where flat ground meets the sky on screen
    let top = -1;
    const flat = Math.min(c.y, this.plain); // from a rooftop you look down on it
    for (let d = 8; d < 60; d += 2) {
      const p = this.project(c.x, flat, c.z - d);
      if (1 - p[1] > top) top = 1 - p[1];
    }
    this.horizon = top;
  }

  // world -> screen, 0..1, with the same bend the ground has
  project(x, y, z) {
    const d = Math.max(0, this.cam.z - z - this.bend.after);
    return project(this.vp, x, y - d * d * this.bendK, z);
  }

  share(P, sheet, shadowTex) {
    const gl = this.gl;
    const u = P.u;
    const e = this.env;
    gl.uniformMatrix4fv(u.uVP, false, this.vp);
    gl.uniformMatrix4fv(u.uLightVP, false, this.lightVP);
    gl.uniform4f(u.uBend, this.cam.z, this.bend.after, this.bendK, 0);
    gl.uniform3fv(u.uSunDir, e.sunDir);
    gl.uniform3fv(u.uSunCol, e.sun);
    gl.uniform3fv(u.uAmb, e.amb);
    gl.uniform3fv(u.uFogCol, e.fog);
    gl.uniform2f(u.uFog, this.cam.dist + e.fogFrom, this.cam.dist + e.fogTo);
    gl.uniform3fv(u.uCam, this.eye);
    gl.uniform4fv(u.uLP, this.lampPos);
    gl.uniform4fv(u.uLC, this.lampCol);
    gl.uniform1i(u.uLN, this.lampCount);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uShadowOn, this.quality.shadow ? 1 : 0);
    gl.uniform1f(u.uShadowTexel, 1 / this.shadow.size);
    const f = this.focus;
    if (f) {
      const p = this.project(f[0], f[1] + 0.9, f[2]);
      const r = Math.min(this.w, this.h * 1.4) * 0.25;
      gl.uniform4f(u.uOcc, p[0] * this.w, (1 - p[1]) * this.h, 0, r);
      gl.uniform4f(u.uOccW, f[0], f[2], 0, 1);
      gl.uniform1f(u.uOccY, f[1]);
    } else gl.uniform4f(u.uOcc, 0, 0, 0, 0);
    this.bindTex(0, sheet, u.uTex);
    this.bindTex(1, shadowTex, u.uShadow);
  }

  bindTex(unit, tex, loc) {
    if (loc === undefined) return;
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(loc, unit);
  }

  pass(P, target, setup) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.fb : null);
    gl.viewport(0, 0, target ? target.w : this.w, target ? target.h : this.h);
    gl.useProgram(P.p);
    setup(P.u);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  drawShadows() {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fb);
    gl.viewport(0, 0, this.shadow.size, this.shadow.size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.pDepth.p);
    gl.uniformMatrix4fv(this.pDepth.u.uVP, false, this.lightVP);
    this.ground.draw();
    this.built.draw();
    this.moving.draw();
    const P = this.pSprite;
    gl.useProgram(P.p);
    this.share(P, this.propTex, this.noShadow.depth);
    this.bindTex(2, this.unitTex, P.u.uTex2);
    gl.uniformMatrix4fv(P.u.uVP, false, this.lightVP);
    gl.uniform1f(P.u.uShadowPass, 1);
    gl.uniform1f(P.u.uShadowOn, 0);
    gl.uniform3fv(P.u.uUp, this.up);
    gl.uniform3fv(P.u.uRight, this.right);
    gl.uniform1f(P.u.uLift, this.lift);
    gl.uniform4f(P.u.uOcc, 0, 0, 0, 0);
    gl.uniform1i(P.u.uMode, 0);
    this.still.draw();
    this.cut.draw();
  }

  render(time) {
    const gl = this.gl;
    if (gl.isContextLost()) return;
    this.time = time % 1000;
    this.resize();
    this.matrices();
    this.cut.upload();
    this.mist.upload();
    this.glow.upload();
    this.ghost.upload();
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LESS);
    if (this.quality.shadow) this.drawShadows();
    // the world
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.fb);
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(...this.env.fog, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const W = this.pWorld;
    gl.useProgram(W.p);
    this.share(W, this.tileTex, this.shadow.depth);
    this.bindTex(2, this.mapTex, W.u.uMap);
    this.bindTex(3, this.noise, W.u.uNoise);
    gl.uniform4fv(W.u.uMapO, this.mapO);
    gl.uniform1f(W.u.uCliff, this.cliff);
    gl.uniform1f(W.u.uRoof, this.roof.id);
    gl.uniform1f(W.u.uRoofFade, this.roof.fade);
    this.built.draw();
    this.moving.draw();
    this.ground.draw();
    // sprites
    gl.depthFunc(gl.LEQUAL);
    const P = this.pSprite;
    gl.useProgram(P.p);
    this.share(P, this.propTex, this.shadow.depth);
    this.bindTex(2, this.unitTex, P.u.uTex2);
    gl.uniform1f(P.u.uShadowPass, 0);
    gl.uniform3fv(P.u.uUp, this.up);
    gl.uniform3fv(P.u.uRight, this.right);
    gl.uniform1f(P.u.uLift, this.lift);
    gl.uniform1i(P.u.uMode, 0);
    this.still.draw();
    gl.uniform4f(P.u.uOcc, 0, 0, 0, 0);
    this.cut.draw();
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.uniform1i(P.u.uMode, 1);
    gl.depthFunc(gl.GREATER);
    this.ghost.draw();
    gl.depthFunc(gl.LEQUAL);
    this.mist.draw();
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.uniform1i(P.u.uMode, 2);
    this.glow.draw();
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    this.finish();
  }

  finish() {
    const gl = this.gl;
    const q = this.quality;
    if (q.dof || q.bloom) {
      this.pass(this.pDown, this.half, (u) => {
        this.bindTex(0, this.scene.tex, u.uSrc);
        gl.uniform2f(u.uTexel, 1 / this.w, 1 / this.h);
      });
    }
    if (q.bloom) {
      this.pass(this.pBright, this.q1, (u) => this.bindTex(0, this.half.tex, u.uSrc));
      for (let k = 0; k < 2; k++) {
        this.pass(this.pBlur, this.q2, (u) => {
          this.bindTex(0, this.q1.tex, u.uSrc);
          gl.uniform2f(u.uDir, (1.5 + k) / this.q1.w, 0);
        });
        this.pass(this.pBlur, this.q1, (u) => {
          this.bindTex(0, this.q2.tex, u.uSrc);
          gl.uniform2f(u.uDir, 0, (1.5 + k) / this.q1.h);
        });
      }
    }
    if (q.dof) {
      const r = Math.max(1, this.h / 900);
      this.pass(this.pBlur, this.half2, (u) => {
        this.bindTex(0, this.half.tex, u.uSrc);
        gl.uniform2f(u.uDir, r / this.half.w, 0);
      });
      this.pass(this.pBlur, this.half, (u) => {
        this.bindTex(0, this.half2.tex, u.uSrc);
        gl.uniform2f(u.uDir, 0, r / this.half.h);
      });
    }
    const p = this.post;
    const e = this.env;
    this.pass(this.pFinal, null, (u) => {
      this.bindTex(0, this.scene.tex, u.uScene);
      this.bindTex(1, this.half.tex, u.uBlur);
      this.bindTex(2, this.q1.tex, u.uBloom);
      this.bindTex(3, this.scene.depth, u.uDepth);
      this.bindTex(4, this.skyTex, u.uSky);
      gl.uniform2f(u.uNF, this.near, this.far);
      gl.uniform1f(u.uFocus, this.cam.dist);
      gl.uniform1f(u.uDof, q.dof ? 1 : 0);
      gl.uniform1f(u.uBloomK, q.bloom ? 0.62 : 0);
      gl.uniform1f(u.uFade, p.fade);
      gl.uniform4fv(u.uFlash, p.flash);
      gl.uniform3fv(u.uTint, p.tint);
      gl.uniform1f(u.uTime, this.time % 10);
      gl.uniform1f(u.uSat, p.sat);
      gl.uniform1f(u.uAim, p.aim);
      gl.uniform1f(u.uHurt, p.hurt);
      gl.uniform3fv(u.uVoid, e.void);
      gl.uniform3fv(u.uSkyTint, e.sky);
      gl.uniform3fv(u.uMist, e.fog);
      // the painting: how much of it fits across, and where its horizon sits
      const wide = clamp((this.w / this.h) * 1.32, 0.8, 1);
      const tall = (wide * 1280) / 576 / (this.w / this.h);
      const lean = clamp(0.62 + (this.skyAt || 0) * 0.1, wide / 2, 1 - wide / 2);
      gl.uniform4f(u.uSkyR, lean, wide, this.horizon + 0.026, e.outdoors ? tall : 0);
    });
  }
}

function noiseData() {
  const d = new Uint8Array(64 * 64 * 4);
  let s = 12345;
  for (let i = 0; i < d.length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    d[i] = s & 255;
  }
  return d;
}
