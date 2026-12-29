// Everything on the site that moves as the page scrolls.
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const smooth = value => value * value * (3 - 2 * value);
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const updates = [];

const bar = document.querySelector(".scroll-progress");
updates.push(() => {
  const room = document.documentElement.scrollHeight - innerHeight;
  bar.style.transform = `scaleX(${room > 0 ? clamp(scrollY / room) : 0})`;
});

// Rise into place the first time something is seen.
if (!still) {
  document.documentElement.classList.add("motion");
  const seen = new IntersectionObserver(entries => entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("seen");
    seen.unobserve(entry.target);
  }), { rootMargin: "0px 0px -8% 0px" });
  document.querySelectorAll(".reveal").forEach(item => seen.observe(item));
}

// A statement that lights up word by word.
document.querySelectorAll("[data-words]").forEach(section => {
  if (still) return;
  const line = section.querySelector("h2");
  const words = [];
  (function split(node) {
    [...node.childNodes].forEach(child => {
      if (child.nodeType === Node.ELEMENT_NODE) return split(child);
      const parts = child.textContent.split(/(\s+)/).filter(Boolean).map(text => {
        if (!text.trim()) return document.createTextNode(" ");
        const word = Object.assign(document.createElement("span"), { textContent: text });
        words.push(word);
        return word;
      });
      child.replaceWith(...parts);
    });
  })(line);
  section.classList.add("live");
  updates.push(() => {
    const rect = section.getBoundingClientRect();
    const progress = clamp((innerHeight * .35 - rect.top) / (rect.height - innerHeight * .75));
    words.forEach((word, i) => word.classList.toggle("lit", progress * words.length * 1.12 > i));
    section.classList.toggle("done", progress > .88);
  });
});

// Sets --p from 0 to 1 while an element crosses the middle of the screen.
document.querySelectorAll("[data-progress]").forEach(element => {
  const steps = [...element.querySelectorAll("li")];
  const set = progress => {
    element.style.setProperty("--p", progress);
    steps.forEach((step, i) => step.classList.toggle("on", progress >= i / Math.max(1, steps.length - 1) - .02));
  };
  if (still) return set(1);
  updates.push(() => {
    if (!element.offsetParent) return;
    const rect = element.getBoundingClientRect();
    set(clamp((innerHeight * .92 - rect.top) / (innerHeight * .5)));
  });
});

// Dots that gather into a shape as the section arrives.
document.querySelectorAll("[data-gather]").forEach(async section => {
  const { createDots } = await import("./dots.js");
  const set = createDots(section.querySelector("canvas"), section.dataset.gather.split(" "), { still });
  if (still) return set(1);
  const update = () => {
    const rect = section.getBoundingClientRect();
    const progress = clamp((innerHeight * .9 - rect.top) / (innerHeight * .6));
    set(smooth(progress));
    section.style.setProperty("--p", smooth(clamp(progress * 1.4 - .4)));
  };
  updates.push(update);
  update();
});

// Pinned stories: the page holds still while scrolling moves through the steps.
document.querySelectorAll("[data-story]").forEach(async section => {
  const steps = [...section.querySelectorAll(".step")];
  const rail = [...section.querySelectorAll(".rail button")];
  const canvas = section.querySelector("canvas");
  const messages = [...section.querySelectorAll(".chat li")];
  let draw = () => {};
  // Every message keeps its place. If they don't all fit, the conversation moves up to show the latest.
  const followChat = () => {
    if (!messages.length) return;
    const chat = messages[0].parentElement, latest = messages[section.dataset.active || 0];
    const up = Math.max(0, latest.offsetTop + latest.offsetHeight - chat.clientHeight);
    chat.style.transform = up ? `translateY(${-up}px)` : "";
    messages.forEach(message => message.classList.toggle("past", message.offsetTop < up));
  };
  if (!still) section.classList.add("live");
  const update = () => {
    const rect = section.getBoundingClientRect();
    const position = clamp(-rect.top / Math.max(1, rect.height - innerHeight)) * steps.length;
    const active = Math.min(steps.length - 1, Math.floor(position));
    if (section.dataset.active !== String(active)) {
      section.dataset.active = active;
      steps.forEach((step, i) => step.classList.toggle("on", i === active));
      rail.forEach((button, i) => {
        if (i === active) button.setAttribute("aria-current", "step");
        else button.removeAttribute("aria-current");
      });
      messages.forEach((message, i) => message.classList.toggle("on", i <= active));
      followChat();
    }
    rail.forEach((button, i) => button.style.setProperty("--fill", clamp(position - i)));
    draw(position);
  };
  if (!still) {
    updates.push(update);
    rail.forEach((button, i) => button.addEventListener("click", () => {
      const top = scrollY + section.getBoundingClientRect().top;
      scrollTo({ top: top + (i + .45) / steps.length * (section.offsetHeight - innerHeight), behavior: "smooth" });
    }));
    update();
    if (messages.length) new ResizeObserver(followChat).observe(messages[0].parentElement);
  }
  if (!canvas) return;
  if (section.dataset.story === "lock") {
    const { drawLock, lockReady } = await import("./lock.js");
    await lockReady;
    if (still) {
      new ResizeObserver(() => drawLock(canvas, 1)).observe(canvas);
      return;
    }
    let shown = 0, goal = 0, frame = null;
    const tick = () => {
      shown += (goal - shown) * .16;
      if (Math.abs(goal - shown) < .001) shown = goal;
      drawLock(canvas, shown);
      frame = shown === goal ? null : requestAnimationFrame(tick);
    };
    draw = position => {
      goal = clamp(.06 + position / (steps.length - .35) * .94);
      if (frame === null && (goal !== shown)) frame = requestAnimationFrame(tick);
    };
    new ResizeObserver(() => drawLock(canvas, shown)).observe(canvas);
  } else {
    const { createDots } = await import("./dots.js");
    const set = createDots(canvas, section.dataset.story.split(" "), { still });
    if (still) return set(Infinity);
    // Hold each shape while its step is read, and change it as the step changes.
    draw = position => {
      const middle = clamp(position - .5, 0, steps.length - 1), base = Math.floor(middle);
      set(base + smooth(clamp((middle - base - .22) / .56)));
    };
  }
  update();
});

let waiting = false;
function run() {
  waiting = false;
  updates.forEach(update => update());
}
function request() {
  if (waiting) return;
  waiting = true;
  requestAnimationFrame(run);
}
addEventListener("scroll", request, { passive: true });
addEventListener("resize", request);
new ResizeObserver(request).observe(document.body);
run();
