// Alien Client website: the download link and the hero's eyes. No requests, no tracking.

// The release URL lives once, on #download-link. Other download buttons copy it (without JS they jump to #download).
const downloadLink = document.getElementById("download-link");
for (const a of document.querySelectorAll("[data-download]")) a.href = downloadLink.href;

// The eyes: the glints (and a little the eyes) follow the pointer; they glance at the last tap on touch;
// a blink every 6 to 10 s. Transforms only. With reduced motion nothing moves.
const svg = document.querySelector("[data-eyes]");
const hero = svg.closest("section");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const [vbX, vbY, vbW] = svg.getAttribute("viewBox").split(" ").map(Number);

const GLINT = { x: 9, y: 13 }; // furthest glint travel, SVG units (the eye is taller than wide)
const LOOK = { x: 1.6, y: 2 }; // furthest travel of the whole eye
const FALLOFF = 0.6; // pointer distance, in eye-widths, at which the gaze is half way out
const TAU = 90; // ms, lerp time constant

const eyes = [...svg.querySelectorAll(".eye")].map((eye) => {
  const [cx, cy] = eye.dataset.eye.split(" ").map(Number);
  return { eye, look: eye.querySelector(".look"), glint: eye.querySelector(".glint"), cx, cy, x: 0, y: 0, tx: 0, ty: 0 };
});

let pointer = null; // last pointer position in client px, or null to look straight ahead
let visible = false;
let frame = 0;
let last = 0;
let blinkTimer = 0;

function aim() {
  const r = svg.getBoundingClientRect();
  const scale = r.width / vbW;
  const reach = FALLOFF * 45 * scale; // an eye is about 45 SVG units wide
  for (const e of eyes) {
    if (!pointer) { e.tx = 0; e.ty = 0; continue; }
    const dx = pointer.x - (r.left + (e.cx - vbX) * scale);
    const dy = pointer.y - (r.top + (e.cy - vbY) * scale);
    const d = Math.hypot(dx, dy) + reach; // saturates: |target| < 1, so the glint stays inside its ellipse
    e.tx = dx / d;
    e.ty = dy / d;
  }
}

function tick(now) {
  const dt = Math.min(64, now - (last || now - 16));
  last = now;
  const k = 1 - Math.exp(-dt / TAU);
  aim();
  let moving = false;
  for (const e of eyes) {
    e.x += (e.tx - e.x) * k;
    e.y += (e.ty - e.y) * k;
    if (Math.abs(e.tx - e.x) > 0.002 || Math.abs(e.ty - e.y) > 0.002) moving = true;
    e.look.style.transform = `translate(${(e.x * LOOK.x).toFixed(3)}px, ${(e.y * LOOK.y).toFixed(3)}px)`;
    e.glint.style.transform = `translate(${(e.x * GLINT.x).toFixed(3)}px, ${(e.y * GLINT.y).toFixed(3)}px)`;
  }
  frame = moving && visible ? requestAnimationFrame(tick) : 0;
  if (!frame) last = 0;
}

function wake() {
  if (!frame && visible) frame = requestAnimationFrame(tick);
}

function onMove(ev) {
  if (ev.pointerType !== "mouse") return;
  pointer = { x: ev.clientX, y: ev.clientY };
  wake();
}
function onTap(ev) {
  if (ev.pointerType === "mouse") return;
  pointer = { x: ev.clientX, y: ev.clientY };
  wake();
}
function onLeave(ev) {
  if (ev.relatedTarget || ev.pointerType !== "mouse") return;
  pointer = null; // the pointer left the window: look back at the viewer
  wake();
}

function blink() {
  if (visible && !document.hidden) {
    for (const e of eyes) {
      e.eye.animate(
        [
          { transform: "scaleY(1)", easing: "cubic-bezier(0.77, 0, 0.175, 1)" },
          { transform: "scaleY(0.08)", offset: 0.4, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
          { transform: "scaleY(1)" },
        ],
        { duration: 140 },
      );
    }
  }
  scheduleBlink();
}
function scheduleBlink() {
  clearTimeout(blinkTimer);
  blinkTimer = setTimeout(blink, 6000 + Math.random() * 4000);
}

const io = new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) wake();
});

function start() {
  addEventListener("pointermove", onMove, { passive: true });
  addEventListener("pointerdown", onTap, { passive: true });
  document.addEventListener("pointerout", onLeave, { passive: true });
  addEventListener("scroll", wake, { passive: true });
  io.observe(hero);
  scheduleBlink();
}
function stop() {
  removeEventListener("pointermove", onMove);
  removeEventListener("pointerdown", onTap);
  document.removeEventListener("pointerout", onLeave);
  removeEventListener("scroll", wake);
  io.disconnect();
  clearTimeout(blinkTimer);
  cancelAnimationFrame(frame);
  frame = 0;
  visible = false;
  for (const e of eyes) {
    e.x = e.y = e.tx = e.ty = 0;
    e.look.style.transform = e.glint.style.transform = "";
  }
}

if (!reduce.matches) start();
reduce.addEventListener("change", () => (reduce.matches ? stop() : start()));
