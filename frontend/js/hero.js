import { h } from "./dom.js";
import { t } from "./i18n.js";

/**
 * Hosts one Hairline figure (vendor/hairline-kernel.js must load first). The figure
 * file calls window.hairline(figure); we mount it once and keep the node across
 * re-renders, so changing language never restarts it. The figure's read-out keys
 * ("farm", "rest", …) are shown through t("figure_<key>").
 */
export function createFigure(src, labelKey) {
  const stage = h("div", { class: "figure__stage" });
  const readout = h("p", { class: "figure__read", "aria-hidden": "true" });
  const el = h("figure", { class: "figure" }, stage, readout);
  let key = "rest";

  const relabel = () => {
    stage.setAttribute("aria-label", t(labelKey));
    readout.textContent = t(`figure_${key}`);
  };

  window.hairline = (figure) => {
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
  import(src).catch((err) => console.warn("Figure unavailable", err));

  relabel();
  return { el, relabel };
}
