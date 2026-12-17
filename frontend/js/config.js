// Every frontend setting lives here.
export const CONFIG = {
  appName: "Sahayak",
  logo: "assets/logo.svg",
  apiBase: "",
  // Counts behind the home page charts, built by scripts/build_insights.py.
  insights: "/data/insights.json",
  // Line illustrations (Icons8 Open Doodles), stored in the repo.
  illustrations: { about: "assets/illustrations/gardening.svg", empty: "assets/illustrations/tray.svg" },
  updated: "2026-12-16",
  repo: "https://github.com/ishansurdi/BharatGen-2026",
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
  // Hairline figures (see js/hero.js); src is relative to js/hero.js, keys prefixes the read-out strings.
  figures: {
    hero: { name: "cabinet", src: "../figures/cabinet.js", label: "figureLabel", keys: "figure_" },
    board: { name: "sorter", src: "../figures/sorter.js", label: "sorterLabel", keys: "sorter_" },
  },
  // Icons8 line icons (style "ios"), tinted ink, or a collection's own colour.
  icons8: (id, color = "1f2a44") => `https://img.icons8.com/?id=${id}&format=png&size=96&color=${color}`,
  // Each collection's colour, for icon tints; the same values as --c-* in css/tokens.css.
  colors: { farmer: "2f6b3f", complaint: "a3401c", legal: "8a5a00" },
  art: {
    farmer: "HmjWrxdaZoNl", complaint: "fseuMDqa7OiL", legal: "4911", languages: "10728",
    trust1: "37930", trust2: "6650", trust3: "I9edAfpSf8EF", trust4: "tXZRYH4mKfxQ",
    privacy: "7968", accessibility: "23608", phone: "9659",
  },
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
  // A law match this close leads the results as the law card, with the complaint office below it.
  lawFirstAt: 0.75,
  // National helplines shown on the home page and in the footer.
  helplines: [
    { number: "112", key: "help_emergency" },
    { number: "1930", key: "help_cyber" },
    { number: "181", key: "help_women" },
    { number: "1098", key: "help_child" },
    { number: "14567", key: "help_elder" },
    { number: "1800-180-1551", key: "help_kisan" },
  ],
  // Param 2 Embedding's languages, each in its own script.
  modelLanguages: ["English", "অসমীয়া", "বাংলা", "बड़ो", "डोगरी", "ગુજરાતી", "हिन्दी", "ಕನ್ನಡ", "کٲشُر", "कोंकणी", "मैथिली",
    "മലയാളം", "ꯃꯤꯇꯩꯂꯣꯟ", "मराठी", "नेपाली", "ଓଡ଼ିଆ", "ਪੰਜਾਬੀ", "संस्कृतम्", "ᱥᱟᱱᱛᱟᱲᱤ", "سنڌي", "தமிழ்", "తెలుగు", "اردو"],
  // Where the records come from (names stay in English; links go to the publishers).
  sources: [
    { name: "Kisan Call Centre call records, Maharashtra 2024–2026", by: "data.gov.in", url: "https://www.data.gov.in/", used: "sources_kcc" },
    { name: "Central acts (BNS, BNSS, Consumer Protection, IT Act, Seeds Act and others)", by: "India Code", url: "https://www.indiacode.nic.in/", used: "sources_central" },
    { name: "Maharashtra state acts (19)", by: "Law and Judiciary Department, Maharashtra", url: "https://lj.maharashtra.gov.in/", used: "sources_state" },
    { name: "Government Resolutions (GRs)", by: "Government of Maharashtra", url: "https://gr.maharashtra.gov.in/", used: "sources_gr" },
  ],
};
