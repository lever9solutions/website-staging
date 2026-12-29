// One screen with a headline, a short text, two buttons and a row of choices.
// Content comes from the JSON in the page:
//   { param, lead, accent, text, back, remember, next, items: [{ key, label, accent, text, ideas }] }
// `next` labels the second button once something is chosen, and steps through its `ideas`.
import { createRibbon } from "./ribbon.js";

const $ = selector => document.querySelector(selector);
const data = JSON.parse($("#choices").textContent);
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const stage = $(".stage");
const scene = $(".scene");
const accent = $("h1 em");
const detail = $(".detail");
const primary = $(".scene [data-primary]");
const second = $(".scene [data-second]");
const links = [...document.querySelectorAll(".options a")];
const glide = $(".glide");
const secondLabel = second.textContent;
const questionText = $(".question span");
const again = $(".again");
let chosen = null, idea = 0;

const ribbon = createRibbon($("[data-ribbon]"), () => ({
  top: scene.offsetTop + scene.offsetHeight + 14,
  bottom: stage.offsetHeight - 16,
  half: 520,
}));

function swap(element, change, distance = 8) {
  change();
  if (reduce.matches) return;
  element.getAnimations().forEach(animation => animation.cancel());
  element.animate([
    { opacity: 0, filter: "blur(6px)", transform: `translateY(${distance}px)` },
    { opacity: 1, filter: "blur(0)", transform: "none" },
  ], { duration: 420, easing: "cubic-bezier(.22, .8, .24, 1)" });
}
function setHeadline(item) {
  const text = (item || data).accent;
  if (accent.textContent !== text) swap(accent, () => { accent.textContent = text; });
}
function setDetail() {
  const { title, text } = chosen?.ideas?.[idea] || chosen || data;
  swap(detail, () => {
    detail.replaceChildren();
    if (title) detail.append(Object.assign(document.createElement("strong"), { textContent: title }));
    detail.append(Object.assign(document.createElement("p"), { textContent: text }));
  });
}

// A soft highlight follows the pointer and rests on the current choice.
function moveGlide(link) {
  if (!link) return glide.classList.remove("on");
  const appearing = !glide.classList.contains("on");
  if (appearing) glide.style.transition = "opacity .3s";
  glide.style.width = link.offsetWidth + "px";
  glide.style.height = link.offsetHeight + "px";
  glide.style.transform = `translate(${link.offsetLeft}px, ${link.offsetTop}px)`;
  if (appearing) { glide.offsetWidth; glide.style.transition = ""; }
  glide.classList.add("on");
}
const linkFor = item => links[data.items.indexOf(item)];

let leaving;
function preview(index) {
  clearTimeout(leaving);
  setHeadline(data.items[index]);
  moveGlide(links[index]);
  ribbon.lift(links[index]);
}
function endPreview() {
  clearTimeout(leaving);
  leaving = setTimeout(() => {
    setHeadline(chosen);
    moveGlide(linkFor(chosen));
    ribbon.lift(null);
  }, 160);
}

function choose(item, animate = true) {
  chosen = item;
  idea = 0;
  links.forEach((link, i) => {
    if (data.items[i] === item) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  });
  setHeadline(item);
  setDetail();
  moveGlide(linkFor(item));
  setActions();
  questionText.hidden = Boolean(item);
  again.hidden = !item;
  if (data.remember) {
    try {
      if (item) sessionStorage.setItem("lever9.business", item.key);
      else sessionStorage.removeItem("lever9.business");
    } catch { /* The address still carries the choice. */ }
  }
  if (!animate) return;
  const url = new URL(location.href);
  if (item) url.searchParams.set(data.param, item.key);
  else url.searchParams.delete(data.param);
  history.replaceState(null, "", url);
  ribbon.wave("unfold");
}
function setActions() {
  primary.textContent = chosen ? "Talk about this" : "Book a call";
  if (chosen) {
    primary.dataset.topic = chosen.ideas?.[idea].title || chosen.label;
    primary.dataset.business = chosen.ideas ? chosen.label : "";
  } else {
    delete primary.dataset.topic;
    delete primary.dataset.business;
  }
  if (data.next) second.textContent = chosen ? data.next : secondLabel;
}

links.forEach((link, i) => {
  link.addEventListener("pointerenter", event => { if (event.pointerType === "mouse") preview(i); });
  link.addEventListener("pointerleave", event => { if (event.pointerType === "mouse") endPreview(); });
  link.addEventListener("focus", () => { if (link.matches(":focus-visible")) preview(i); });
  link.addEventListener("blur", endPreview);
  link.addEventListener("click", event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (chosen !== data.items[i]) choose(data.items[i]);
  });
});
second.addEventListener("click", event => {
  if (!data.next || !chosen) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  idea = (idea + 1) % chosen.ideas.length;
  setDetail();
  setActions();
  ribbon.wave("unfold");
}, true);
again.addEventListener("click", () => {
  const link = linkFor(chosen);
  choose(null);
  link.focus({ preventScroll: true });
});

new ResizeObserver(() => { moveGlide(linkFor(chosen)); ribbon.redraw(); }).observe(scene);
document.fonts.ready.then(() => moveGlide(linkFor(chosen)));
const requested = new URLSearchParams(location.search).get(data.param);
const initial = data.items.find(item => item.key === requested);
if (initial) choose(initial, false);
