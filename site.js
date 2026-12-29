const calendarUrl = "https://calendly.com/ekishinevsky/30min";
const email = "lever9solutions@gmail.com";

// Return to the business the visitor chose earlier in this tab.
function updateHome() {
  try {
    const business = sessionStorage.getItem("lever9.business");
    document.querySelectorAll("a[data-home]").forEach(link => {
      link.href = business ? "index.html?business=" + encodeURIComponent(business) : "index.html";
    });
  } catch { /* The plain home link still works without storage. */ }
}
if (document.querySelector(".home-link")) {
  updateHome();
  addEventListener("pageshow", updateHome);
}

// Book without leaving the page. Links still open contact.html in a new tab or without JavaScript.
let booking;
function createBooking() {
  booking = document.createElement("dialog");
  booking.className = "booking";
  booking.setAttribute("aria-labelledby", "booking-title");
  booking.innerHTML = `
    <div class="booking-head">
      <h2 id="booking-title" tabindex="-1" autofocus>Book a call</h2>
      <p></p>
      <button class="close" type="button" aria-label="Close"></button>
    </div>
    <div class="calendar"></div>
    <div class="booking-foot"><a data-later>Not ready? Email this to yourself</a><a href="mailto:${email}">Email us instead</a></div>`;
  document.body.append(booking);
  booking.querySelector(".close").addEventListener("click", () => booking.close());
  booking.addEventListener("click", event => { if (event.target === booking) booking.close(); });
}

function openBooking(topic = "", business = "") {
  if (!booking) createBooking();
  booking.querySelector("p").textContent = topic
    ? "30 minutes with a founder. We’ll start with “" + topic + ".”"
    : "30 minutes with a founder. Bring a question or a project.";
  const later = booking.querySelector("[data-later]");
  later.hidden = !topic;
  later.href = "mailto:?subject=" + encodeURIComponent("Lever9: " + topic)
    + "&body=" + encodeURIComponent(topic + "\n\nSee the ideas again or book a call:\n" + location.href);
  const url = new URL(calendarUrl);
  url.search = new URLSearchParams({ embed_type: "Inline", embed_domain: location.hostname, primary_color: "2264bc", hide_event_type_details: 1 });
  // a2 is the form's second question: which process would you most like to improve?
  if (topic) url.searchParams.set("a2", topic + (business ? " (" + business + ")" : ""));
  const calendar = booking.querySelector(".calendar");
  // Keep the visitor's place if they reopen the same booking.
  if (calendar.firstChild?.src !== url.href) {
    const frame = document.createElement("iframe");
    frame.src = url.href;
    frame.title = "Choose a time for your call";
    calendar.replaceChildren(frame);
  }
  booking.showModal();
}

if (!document.querySelector(".contact")) {
  document.addEventListener("click", event => {
    const link = event.target.closest('a[href^="contact.html"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    document.querySelector("#menu:popover-open")?.hidePopover();
    openBooking(link.dataset.topic, link.dataset.business);
  });
}

document.querySelectorAll("#menu a").forEach(link => link.addEventListener("click", () => link.closest("#menu").hidePopover?.()));

const pageRibbon = document.querySelector(".page-top [data-ribbon]");
if (pageRibbon) {
  import("./ribbon.js").then(({ createRibbon }) => createRibbon(pageRibbon, () => {
    const height = pageRibbon.clientHeight;
    return { top: height - (innerWidth < 681 ? 150 : 190), bottom: height - 10, half: 9999 };
  }));
}

const more = document.querySelector(".more");
if (more) {
  document.addEventListener("click", event => { if (!more.contains(event.target)) more.open = false; });
  more.querySelectorAll("a").forEach(link => link.addEventListener("click", () => { more.open = false; }));
  more.addEventListener("focusout", event => { if (event.relatedTarget && !more.contains(event.relatedTarget)) more.open = false; });
  more.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    more.open = false;
    more.querySelector("summary").focus();
  });
}

// Links to a row on this page open it instead of leaving.
document.querySelectorAll("[data-open]").forEach(link => link.addEventListener("click", event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const row = document.getElementById(link.dataset.open);
  if (!row) return;
  event.preventDefault();
  row.open = true;
  row.querySelector("summary").focus({ preventScroll: true });
  row.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
}));

const calculator = document.querySelector("[data-calculator]");
if (calculator) {
  const money = value => "$" + Math.round(value).toLocaleString("en-US");
  const total = document.querySelector("[data-value]");
  const dots = [...document.querySelectorAll(".week-dots i")];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let shown = 0, goal = 0, moving = null, speaking;
  // The total rolls to its new value as the sliders move.
  const roll = () => {
    shown += (goal - shown) * .14;
    if (Math.abs(goal - shown) < 1) shown = goal;
    total.textContent = money(shown);
    moving = shown === goal ? null : requestAnimationFrame(roll);
  };
  const countTo = value => {
    goal = value;
    if (still) total.textContent = money(goal);
    else if (moving === null) moving = requestAnimationFrame(roll);
  };
  const units = { people: v => v, hours: v => v, share: v => v + "%", cost: money };
  const update = () => {
    const value = {};
    for (const [name, format] of Object.entries(units)) {
      const input = calculator.elements[name];
      value[name] = Number(input.value);
      input.closest(".field").querySelector("output").textContent = format(value[name]);
    }
    const hours = Math.round(value.people * value.hours * 48 * value.share / 100);
    const weeks = value.hours * 48 * value.share / 100 / 40;
    const amount = weeks < 10 ? Math.round(weeks * 10) / 10 : Math.round(weeks);
    const summary = `${hours.toLocaleString("en-US")} hours a year`;
    countTo(hours * value.cost);
    document.querySelector("[data-hours]").textContent = summary;
    document.querySelector("[data-weeks]").textContent = `About ${amount} ${amount === 1 ? "week" : "weeks"} a year for each person`;
    dots.forEach((dot, i) => dot.style.setProperty("--on", Math.min(1, Math.max(0, weeks - i))));
    clearTimeout(speaking);
    speaking = setTimeout(() => { document.querySelector("[data-spoken]").textContent = `${money(hours * value.cost)}, ${summary}`; }, 500);
  };
  calculator.addEventListener("input", update);
  update();
}
