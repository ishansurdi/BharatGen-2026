import { CONFIG } from "./config.js";

// Interface text in each language. Content itself comes from the data, never generated.
const STRINGS = {
  en: {
    skip: "Skip to main content",
    tagline: "Ask in your language. Get answers from real records.",
    prototype: "Independent prototype · not a government website",
    language: "Language",
    textSize: "Text size",
    tabSearch: "Search",
    tabBoard: "Department board",
    searchLabel: "Describe your question or problem",
    searchHint: "Type, or use the mic on your phone keyboard. Any language works.",
    searchButton: "Search",
    examplesLabel: "Try:",
    examples: ["Yellow leaves on my soybean crop", "Water supply stopped in our village for a week",
      "Money was taken from my account after a fake call"],
    searching: "Searching…",
    match: "match",
    why: "Why this result",
    noMatch: "No confident answer. These are the closest:",
    noResults: "Nothing close enough was found.",
    fileComplaint: "Send this as a complaint",
    routedTo: "Assigned to",
    because: "Because it is similar to these past complaints:",
    runnerUp: "Second choice",
    review: "Not sure which department. Sent for human review.",
    repeat: "A similar complaint was already received",
    boardTitle: "Complaints by department",
    reviewTitle: "Needs human review",
    reviewEmpty: "Nothing is waiting for review.",
    reports: "similar reports",
    error: "Something went wrong. Please try again.",
    footer: "Built for BharatGen Embeddathon 2026. Param 2 Embedding is the only AI model used. Design follows UX4G and GIGW 3.0.",
    engine_farmer: "Answers given to farmers",
    engine_complaint: "Where to complain",
    engine_legal: "Law that may apply",
  },
  mr: {
    skip: "मुख्य मजकुराकडे जा",
    tagline: "तुमच्या भाषेत विचारा. खऱ्या नोंदींमधून उत्तरे मिळवा.",
    prototype: "स्वतंत्र प्रायोगिक प्रणाली · सरकारी संकेतस्थळ नाही",
    language: "भाषा",
    textSize: "अक्षरांचा आकार",
    tabSearch: "शोधा",
    tabBoard: "विभाग फलक",
    searchLabel: "तुमचा प्रश्न किंवा समस्या लिहा",
    searchHint: "टाइप करा किंवा फोनच्या कीबोर्डवरील माइक वापरा. कोणतीही भाषा चालेल.",
    searchButton: "शोधा",
    examplesLabel: "उदाहरणे:",
    examples: ["सोयाबीनची पाने पिवळी पडत आहेत", "आमच्या गावात आठवडाभर पाणी आले नाही",
      "पीक विम्याचे पैसे अजून मिळाले नाहीत"],
    searching: "शोधत आहे…",
    match: "जुळणी",
    why: "हा निकाल का?",
    noMatch: "खात्रीशीर उत्तर सापडले नाही. सर्वात जवळची उत्तरे:",
    noResults: "पुरेसे जवळचे काहीही सापडले नाही.",
    fileComplaint: "ही तक्रार म्हणून पाठवा",
    routedTo: "सोपवले",
    because: "कारण ती या जुन्या तक्रारींसारखी आहे:",
    runnerUp: "दुसरा पर्याय",
    review: "कोणता विभाग हे निश्चित नाही. मानवी तपासणीसाठी पाठवले.",
    repeat: "अशीच तक्रार आधी आली आहे",
    boardTitle: "विभागनिहाय तक्रारी",
    reviewTitle: "मानवी तपासणी आवश्यक",
    reviewEmpty: "तपासणीसाठी काहीही प्रलंबित नाही.",
    reports: "सारख्या तक्रारी",
    error: "काहीतरी चुकले. कृपया पुन्हा प्रयत्न करा.",
    footer: "BharatGen Embeddathon 2026 साठी बनवले. फक्त Param 2 Embedding हे AI मॉडेल वापरले आहे. रचना UX4G आणि GIGW 3.0 नुसार.",
    engine_farmer: "शेतकऱ्यांना दिलेली उत्तरे",
    engine_complaint: "तक्रार कुठे करावी",
    engine_legal: "लागू होऊ शकणारा कायदा",
  },
  hi: {
    skip: "मुख्य सामग्री पर जाएँ",
    tagline: "अपनी भाषा में पूछें. असली रिकॉर्ड से जवाब पाएँ.",
    prototype: "स्वतंत्र प्रोटोटाइप · सरकारी वेबसाइट नहीं",
    language: "भाषा",
    textSize: "अक्षर का आकार",
    tabSearch: "खोजें",
    tabBoard: "विभाग बोर्ड",
    searchLabel: "अपना सवाल या समस्या लिखें",
    searchHint: "टाइप करें या फ़ोन कीबोर्ड का माइक इस्तेमाल करें. कोई भी भाषा चलेगी.",
    searchButton: "खोजें",
    examplesLabel: "उदाहरण:",
    examples: ["कपास में गुलाबी सुंडी लग गई है", "राशन दुकानदार पूरा अनाज नहीं देता",
      "ज़मीन के 7/12 में मेरा नाम गलत है"],
    searching: "खोज रहे हैं…",
    match: "मिलान",
    why: "यह नतीजा क्यों?",
    noMatch: "पक्का जवाब नहीं मिला. सबसे नज़दीकी नतीजे:",
    noResults: "कुछ भी पर्याप्त नज़दीक नहीं मिला.",
    fileComplaint: "इसे शिकायत के रूप में भेजें",
    routedTo: "सौंपा गया",
    because: "क्योंकि यह इन पुरानी शिकायतों जैसी है:",
    runnerUp: "दूसरा विकल्प",
    review: "विभाग तय नहीं हो सका. मानवीय जाँच के लिए भेजा गया.",
    repeat: "ऐसी ही शिकायत पहले आ चुकी है",
    boardTitle: "विभाग के अनुसार शिकायतें",
    reviewTitle: "मानवीय जाँच ज़रूरी",
    reviewEmpty: "जाँच के लिए कुछ बाकी नहीं है.",
    reports: "मिलती-जुलती शिकायतें",
    error: "कुछ गड़बड़ हुई. कृपया फिर कोशिश करें.",
    footer: "BharatGen Embeddathon 2026 के लिए बनाया गया. केवल Param 2 Embedding AI मॉडल इस्तेमाल हुआ है. डिज़ाइन UX4G और GIGW 3.0 के अनुसार.",
    engine_farmer: "किसानों को दिए गए जवाब",
    engine_complaint: "शिकायत कहाँ करें",
    engine_legal: "लागू हो सकने वाला कानून",
  },
};

let lang = localStorage.getItem("lang") || CONFIG.defaultLanguage;

export const currentLang = () => lang;

export function setLang(code) {
  lang = code;
  localStorage.setItem("lang", code);
  document.documentElement.lang = code;
}

/** Interface string for a key. */
export const t = (key) => STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key;

/** A data value that may be {en, mr, hi}: pick the current language. */
export const pick = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value[lang] ?? value.en ?? "" : value;
