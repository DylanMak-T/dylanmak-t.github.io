// Keep the front card a regular repository link, including on touch screens.
function createDepthCarousel(region) {
  const stack = region.querySelector("#cards");
  const dots = region.querySelector("#dots");
  const previous = region.querySelector("#previous");
  const next = region.querySelector("#next");
  const announce = region.querySelector("#announcement");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let cards = [], position = 0, active = 0, animation = 0;
  let drag = null, dragged = false;
  const wrap = n => (n % cards.length + cards.length) % cards.length;

  function draw() {
    cards.forEach((card, index) => {
      // Wrap behind the stack once the outgoing card has faded out on the left.
      const distance = wrap(index - position + 0.7) - 0.7;
      const depth = Math.max(0, distance);
      const x = distance < 0 ? 0.98 * distance : 0.25 * depth / (1 + 0.15 * depth);
      const opacity = Math.min(1, (distance + 0.7) * 1.7, (cards.length - 0.7 - distance) * 3, 4 - depth);
      card.style.zIndex = 10 - Math.floor(distance);
      card.style.transform = 'translate3d(' + x * 100 + '%, 0, 0) scale(' + Math.pow(0.84, distance) + ')';
      card.style.filter = 'brightness(' + Math.max(0.54, 1 - depth * 0.15) + ') blur(' + depth * 0.68 + 'px)';
      card.style.opacity = Math.max(0, opacity);
      card.style.visibility = opacity > 0 ? "visible" : "hidden";
    });
  }

  function settle(index) {
    const refocus = stack.contains(document.activeElement);
    active = position = wrap(index);
    cards.forEach((card, i) => {
      card.inert = i !== active;
      dots.children[i].setAttribute("aria-pressed", String(i === active));
    });
    draw();
    if (refocus) cards[active].focus({ preventScroll: true });
    announce.textContent = (active + 1) + " / " + cards.length + " · " + cards[active].querySelector("strong").textContent;
  }

  function go(index) {
    if (cards.length < 2) return;
    cancelAnimationFrame(animation);
    if (reduced.matches || Math.abs(index - position) > 1.5) return settle(index);
    const start = position, begin = performance.now();
    function tick(now) {
      const t = Math.min(1, Math.max(0, now - begin) / 430);
      if (t === 1) return settle(index);
      position = start + (index - start) * (1 - (1 - t) ** 3);
      draw();
      animation = requestAnimationFrame(tick);
    }
    animation = requestAnimationFrame(tick);
  }

  function set(links, start) {
    cancelAnimationFrame(animation);
    cards = links;
    drag = null;
    dragged = false;
    position = active = start;
    const multiple = cards.length > 1;
    previous.hidden = next.hidden = dots.hidden = !multiple;
    stack.classList.toggle("multiple", multiple);
    stack.replaceChildren(...cards);
    dots.replaceChildren();
    announce.textContent = "";
    if (!multiple) return;
    cards.forEach((card, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.ariaLabel = (index + 1) + " · " + card.querySelector("strong").textContent;
      button.onclick = () => go(index);
      dots.append(button);
    });
    settle(start);
  }

  previous.onclick = () => go(active - 1);
  next.onclick = () => go(active + 1);
  region.addEventListener("keydown", event => {
    if (cards.length < 2 || event.ctrlKey || event.altKey || event.metaKey) return;
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    go(active + step);
  });
  stack.addEventListener("pointerdown", event => {
    if (cards.length < 2 || !event.isPrimary || event.button !== 0) return;
    dragged = false;
    drag = { id: event.pointerId, x: event.clientX, width: stack.clientWidth };
  });
  stack.addEventListener("pointermove", event => {
    if (drag?.id !== event.pointerId) return;
    const distance = (drag.x - event.clientX);
    if (!dragged && Math.abs(distance) < 7) return;
    if (!dragged) {
      dragged = true;
      stack.setPointerCapture(event.pointerId);
      cancelAnimationFrame(animation);
    }
    drag.delta = Math.max(-1, Math.min(1, distance / (drag.width * 0.8)));
    if (!reduced.matches) {
      position = active + drag.delta;
      draw();
    }
  });
  function finish(event) {
    if (drag?.id !== event.pointerId) return;
    const turn = event.type === "pointerup" && Math.abs(drag.delta) > 0.18;
    if (dragged) go(active + (turn ? Math.sign(drag.delta) : 0));
    drag = null;
  }
  stack.addEventListener("pointerup", finish);
  stack.addEventListener("pointercancel", finish);
  stack.addEventListener("lostpointercapture", finish);
  stack.addEventListener("pointerleave", event => { if (!dragged) finish(event); });
  stack.addEventListener("click", event => { if (dragged && event.detail) event.preventDefault(); });
  return { set, current: () => active };
}
