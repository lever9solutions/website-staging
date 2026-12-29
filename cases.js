// One case study at a time: arrows, names, swipe and keyboard.
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const collection = document.querySelector(".cases");
const cases = [...collection.querySelectorAll(".case")];
const names = [...collection.querySelectorAll("[data-show]")];
let current = 0, counting;

function count(value) {
  cancelAnimationFrame(counting);
  const target = Number(value.dataset.count);
  const write = amount => { value.textContent = "$" + Math.round(amount).toLocaleString("en-US"); };
  if (reduce.matches) return write(target);
  const start = performance.now();
  const tick = now => {
    const progress = Math.min(1, (now - start) / 1300);
    write(target * (1 - (1 - progress) ** 4));
    if (progress < 1) counting = requestAnimationFrame(tick);
  };
  counting = requestAnimationFrame(tick);
}

function show(index, direction = 0) {
  current = (index + cases.length) % cases.length;
  cases.forEach((item, i) => { item.hidden = i !== current; });
  names.forEach((button, i) => button.setAttribute("aria-pressed", i === current));
  collection.querySelector("[data-position]").textContent = `${current + 1} of ${cases.length}`;
  count(cases[current].querySelector("[data-count]"));
  dispatchEvent(new Event("resize"));
  if (!direction) return;
  const url = new URL(location.href);
  url.searchParams.set("case", current);
  history.replaceState(null, "", url);
  if (reduce.matches) return;
  cases[current].animate([{ opacity: 0, transform: `translateX(${direction * 44}px)` }, { opacity: 1, transform: "none" }],
    { duration: 520, easing: "cubic-bezier(.22, .8, .24, 1)" });
}

names.forEach((button, i) => button.addEventListener("click", () => { if (i !== current) show(i, i > current ? 1 : -1); }));
collection.querySelector("[data-back]").addEventListener("click", () => show(current - 1, -1));
collection.querySelector("[data-forward]").addEventListener("click", () => show(current + 1, 1));
collection.querySelectorAll("[data-next-case]").forEach(button => button.addEventListener("click", () => {
  show(current + 1, 1);
  collection.scrollIntoView({ behavior: reduce.matches ? "instant" : "smooth" });
}));
collection.querySelector(".case-picker").addEventListener("keydown", event => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (step) { event.preventDefault(); show(current + step, step); }
});
let start;
collection.addEventListener("touchstart", event => { start = event.touches.length === 1 ? event.touches[0] : null; }, { passive: true });
collection.addEventListener("touchend", event => {
  if (!start) return;
  const x = event.changedTouches[0].clientX - start.clientX, y = event.changedTouches[0].clientY - start.clientY;
  start = null;
  if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.8) show(current + (x < 0 ? 1 : -1), x < 0 ? 1 : -1);
}, { passive: true });

const requested = Number(new URLSearchParams(location.search).get("case"));
show(cases[requested] ? requested : 0);
