// Tiny helpers for building pieces of the page.
import { picture } from '../engine/atlas.js';

export const $ = (s, from = document) => from.querySelector(s);

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

export const safe = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// an iPhone or iPad (newer iPads say they're a Mac)
export const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const img = (name, scale = 2) => `<img class="pix" src="${picture(name, scale)}" alt="">`;

// menus answer when the finger lifts, so one tap never does two things
export function tap(node, fn) {
  node.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    fn(e);
  });
}
