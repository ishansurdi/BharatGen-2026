import { h } from "./dom.js";
import { t } from "./i18n.js";

// Figures waiting for their file to load, by the name the file declares.
const waiting = {};
window.hairline = (figure) => waiting[figure.name]?.(figure);

/**
 * Hosts a Hairline figure (vendor/hairline-kernel.js must load first). spec is one
 * entry of CONFIG.figures: {name, src, label, keys}. The figure file calls
 * window.hairline(figure); we mount it once and keep the node across re-renders,
 * so changing page or language never restarts it. Its read-out keys ("farm",
 * "rest", …) are shown through t(keys + key).
 */
export function createFigure(spec) {
  const stage = h("div", { class: "figure__stage" });
  const readout = h("p", { class: "figure__read", "aria-hidden": "true" });
  const el = h("figure", { class: `figure figure--${spec.name}` }, stage, readout);
  let key = "rest";

  const relabel = () => {
    stage.setAttribute("aria-label", t(spec.label));
    readout.textContent = t(`${spec.keys}${key}`);
  };

  waiting[spec.name] = (figure) => {
    delete waiting[spec.name];
    HL.inject(document);
    stage.setAttribute("data-hairline", figure.name);
    stage.setAttribute("role", "img");
    const svg = HL.mk("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, stage);
    const read = {
      get textContent() { return key; },
      set textContent(value) { key = value; relabel(); },
    };
    figure.mount({ stage, svg, read }, figure.range[1]);
    relabel();
    if (!HL.reducedMotion() && figure.tour) {
      const lap = HL.tour(stage, figure.tour, (i) => { if (i === figure.tour.length - 1) lap.stop(); });
    }
  };
  import(spec.src).catch((err) => console.warn("Figure unavailable", err));

  relabel();
  return { el, relabel };
}
