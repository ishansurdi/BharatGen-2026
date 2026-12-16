// Every frontend setting lives here.
export const CONFIG = {
  appName: "Sahayak",
  apiBase: "",
  languages: [
    { code: "en", label: "English" },
    { code: "mr", label: "मराठी" },
    { code: "hi", label: "हिन्दी" },
  ],
  defaultLanguage: "en",
  textScales: [
    { value: 0.9, label: "A-" },
    { value: 1, label: "A" },
    { value: 1.2, label: "A+" },
  ],
  // The hero figure (a Hairline figure; see js/hero.js), relative to js/hero.js.
  figure: "../figures/cabinet.js",
  // Words shown for a similarity score, highest first.
  matchLevels: [
    { min: 0.75, key: "strong" },
    { min: 0.6, key: "close" },
    { min: -1, key: "weak" },
  ],
  // How each engine's records become a card. With "lookup", fields come from that
  // table (loaded from /api/board) for the result's key, over the record's own fields.
  // A field may hold {en, mr, hi}; the current language is picked.
  // "evidence" is the record field listed under "Why this result" (null hides it);
  // "bodyLang" marks the body's language for screen readers.
  engines: {
    farmer: { title: "question", body: "answer", bodyLang: "mr", meta: ["crop", "district", "year", "source"], evidence: "question" },
    complaint: { lookup: "departments", title: "name", body: "description", meta: ["helpline"], evidence: "text" },
    legal: { title: "title", body: "summary", meta: ["act", "section", "scope"], evidence: null },
  },
  engineOrder: ["farmer", "complaint", "legal"],
  complaintEngine: "complaint",
};
