// Keep the covers as real links. Only their positions change in the desktop gallery.
function createGallery(openFrame) {
  const home = document.getElementById("home");
  const region = document.getElementById("gallery");
  const track = document.getElementById("frames");
  const frames = track.children;
  const browse = document.getElementById("browse");
  const desktop = matchMedia("(min-width: 840px) and (min-height: 580px)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let graphicsAvailable;
  let side, step, arc = false;
  let position = 0, target = 0, animation = 0;
  let drag = null, suppressClick = false;

  function canRotate() {
    if (graphicsAvailable === undefined) {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
      graphicsAvailable = !!gl && CSS.supports("transform", "perspective(1px) rotateX(1deg)");
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
    }
    return graphicsAvailable;
  }

  // Three or more covers wrap around the back of the arc. With two, keep real ends.
  function wrap(value) {
    const count = frames.length;
    if (count < 3) return Math.max(0, Math.min(count - 1, value));
    return ((value % count) + count) % count;
  }

  function offset(index) {
    const delta = index - position;
    return frames.length < 3 ? delta : delta - Math.round(delta / frames.length) * frames.length;
  }

  function draw() {
    const current = wrap(Math.round(position));
    const moveFocus = arc && track.contains(document.activeElement);
    for (let i = 0; i < frames.length; i++) {
      const link = frames[i];
      const active = !arc || i === current;
      if (link.tabIndex !== (active ? 0 : -1)) link.tabIndex = active ? 0 : -1;
      link.classList.toggle("current", active);
      link.setAttribute("aria-label", active ? link.dataset.open : link.dataset.select);
      if (!arc) {
        link.hidden = false;
        link.style.removeProperty("transform");
        link.firstElementChild.style.removeProperty("transform");
        continue;
      }

      const distance = offset(i);
      const amount = Math.abs(distance);
      link.hidden = amount >= 1.5;
      if (link.hidden) continue;
      // Offset the lower cover a little further to leave space for the two-line caption.
      const y = distance * step + amount * 14;
      link.style.transform = "translate3d(0," + y + "px,0)";
      link.firstElementChild.style.transform = "perspective(" + side * 4.87 + "px) translateZ(" +
        (-side * 0.4 * distance * distance) + "px) rotateX(" + (-27 * distance) + "deg)";
      link.style.setProperty("--fade", Math.min(1, (1.5 - amount) * 3.5));
      link.style.setProperty("--caption", Math.max(0, 1 - amount * 2.5));
      link.classList.toggle("above", distance < -0.5);
    }
    if (moveFocus && document.activeElement !== frames[current]) {
      frames[current].focus({ preventScroll: true });
    }
    browse.classList.toggle("reverse", frames.length === 2 && current === 1);
  }

  function settle(index = Math.round(position)) {
    cancelAnimationFrame(animation);
    animation = 0;
    position = target = wrap(index);
    draw();
  }

  function layout() {
    if (home.hidden) return;
    const wide = desktop.matches;
    arc = wide && frames.length > 1 && !reduced.matches && canRotate();
    home.classList.toggle("wide", wide);
    home.classList.toggle("arc", arc);
    home.classList.toggle("single", frames.length === 1);
    browse.hidden = !arc;
    const contacts = document.getElementById("contacts");
    if (wide) document.querySelector(".utilities").prepend(contacts);
    else document.querySelector(".actions").append(contacts);
    side = track.offsetWidth;
    step = Math.max(side + 66, side / 2 + innerHeight * 0.245);
    drag = null;
    region.classList.remove("dragging");
    settle(target);
  }

  function slideTo(value) {
    cancelAnimationFrame(animation);
    target = frames.length < 3 ? wrap(value) : value;
    const start = position;
    const begin = performance.now();
    const duration = Math.min(540, 240 + 270 * Math.abs(target - start));
    function animate(time) {
      const t = Math.min(1, Math.max(0, time - begin) / duration);
      if (t === 1) return settle(target);
      position = start + (target - start) * (1 - Math.pow(1 - t, 3.5));
      draw();
      animation = requestAnimationFrame(animate);
    }
    animation = requestAnimationFrame(animate);
  }

  // Consume the entire wheel burst, including momentum and small direction reversals.
  let lastWheelHandled = -Infinity, wheelDistance = 0, wheelConsumed = false;
  region.addEventListener("wheel", event => {
    if (!arc || drag || event.ctrlKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
    event.preventDefault();
    // Count only quiet time between the last delivery and the next input, not time in the event queue.
    if (event.timeStamp - lastWheelHandled > 180) {
      wheelDistance = 0;
      wheelConsumed = Boolean(animation);
    }
    lastWheelHandled = performance.now();
    if (wheelConsumed) return;

    const dy = event.deltaY * (event.deltaMode ? 32 : 1);
    if (dy * wheelDistance < 0) wheelDistance = 0;
    wheelDistance += dy;
    if (Math.abs(wheelDistance) < 12) return;
    wheelConsumed = true;
    slideTo(target + Math.sign(wheelDistance));
  }, { passive: false });

  region.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (!arc || event.button !== 0 || !event.isPrimary || event.target.closest("button")) return;
    drag = { id: event.pointerId, y: event.clientY, moving: false };
  });
  region.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const dy = drag.y - event.clientY;
    if (!drag.moving) {
      if (Math.abs(dy) < 6) return;
      cancelAnimationFrame(animation);
      drag.start = position;
      drag.moving = suppressClick = true;
      region.setPointerCapture(event.pointerId);
      region.classList.add("dragging");
    }
    // Even a full-height drag can reach only the adjacent category.
    const anchor = Math.round(drag.start);
    const next = drag.start + dy / (side * 0.86);
    position = Math.max(anchor - 1, Math.min(anchor + 1, next));
    if (frames.length < 3) position = wrap(position);
    draw();
  });
  function finishDrag(event) {
    if (drag?.id !== event.pointerId) return;
    if (drag.moving) slideTo(Math.round(position));
    drag = null;
    region.classList.remove("dragging");
  }
  region.addEventListener("pointerup", finishDrag);
  region.addEventListener("pointercancel", finishDrag);
  region.addEventListener("lostpointercapture", finishDrag);
  region.addEventListener("pointerleave", event => {
    if (!drag?.moving) finishDrag(event);
  });
  region.addEventListener("dragstart", event => { if (arc) event.preventDefault(); });
  region.addEventListener("keydown", event => {
    if (!arc || event.altKey || event.metaKey || event.ctrlKey) return;
    const direction = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (direction) {
      event.preventDefault();
      slideTo(target + direction);
    }
  });
  track.addEventListener("click", event => {
    const link = event.target.closest(".frame");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (suppressClick && event.detail) return;
    const index = Number(link.dataset.index);
    if (arc && !link.classList.contains("current")) {
      slideTo(Math.round(position + offset(index)));
    } else {
      openFrame(index, link);
    }
  });
  browse.addEventListener("click", () => slideTo(target + (browse.classList.contains("reverse") ? -1 : 1)));
  window.addEventListener("resize", layout);
  reduced.addEventListener("change", layout);

  return { layout, select: settle, current: () => wrap(Math.round(position)) };
}
