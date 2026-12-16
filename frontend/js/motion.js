// Quiet motion: things settle in as they scroll into view, numbers count up, and the
// search box cycles its example. All of it is skipped when the reader asks for less motion.
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const SELECTOR = ".block, .stat, .roads__lines, .dest, .trust li, .chart";

/** Fades sections in once, counts up the stats, and grows charts when they first show. */
export function reveal(root) {
  if (still() || !("IntersectionObserver" in window)) return;
  const seen = new IntersectionObserver((entries) => entries.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    target.classList.add("is-in");
    target.querySelectorAll(".stat__value").forEach(countUp);
    if (target.matches(".stat")) countUp(target.querySelector(".stat__value"));
    seen.unobserve(target);
  }), { rootMargin: "0px 0px -8% 0px" });
  root.querySelectorAll(SELECTOR).forEach((el) => { el.classList.add("will-reveal"); seen.observe(el); });
}

/** Counts a number like "1,61,785" up from zero, keeping its format. */
function countUp(el) {
  if (!el || el.dataset.counted) return;
  el.dataset.counted = "1";
  const text = el.textContent, target = Number(text.replace(/\D/g, ""));
  if (!target) return;
  const fmt = new Intl.NumberFormat("en-IN"), start = performance.now(), ms = 900;
  const step = (now) => {
    const p = Math.min(1, (now - start) / ms);
    el.textContent = p < 1 ? fmt.format(Math.round(target * (1 - (1 - p) ** 3))) : text;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Cycles an input's placeholder through examples while it is empty and not focused. */
export function cyclePlaceholder(input, examples, every = 3500) {
  if (still() || examples.length < 2) return;
  let i = 0;
  const timer = setInterval(() => {
    if (!input.isConnected) return clearInterval(timer);
    if (input.value || document.activeElement === input) return;
    i = (i + 1) % examples.length;
    input.classList.add("is-swapping");
    setTimeout(() => { input.placeholder = examples[i]; input.classList.remove("is-swapping"); }, 250);
  }, every);
}
