# Data sources: BharatGen Embeddathon 2026

Everything the product needs, per engine. Links were checked on 15 Dec 2026 unless marked **(verify)**.

**Timing rule:** planning is allowed before 6 pm IST on 16 Dec, but building is not. Making this list counts as planning. Downloading raw public files is probably fine, but cleaning, splitting and embedding them is building, so do that after 6 pm. Confirm in the Doubt section if unsure.

**Copyright:** Copyright Act s.52(1)(q) allows reproducing (i) anything published in an Official Gazette and (ii) Acts of a legislature *when published with commentary or other original material*. Our plain-language summaries count as that material. Credit every source in the README anyway, since the rules require it.

---

## Engine 1: Farm advice (Kisan Call Centre question-and-answer records)

| # | What | Where | Format / notes |
|---|---|---|---|
| 1.1 | Kisan Call Centre transcripts of farmer questions and expert answers | https://aikosh.indiaai.gov.in/home/datasets/details/kisan_call_centre_kcc_transcripts_of_farmers_queries_and_answers.html | Open Government License – India. District-wise and month-wise; fields include state, district, crop, query type, the question and the answer. Needs an AIKosh login to download. |
| 1.2 | Same dataset on data.gov.in | https://www.data.gov.in/resource/kisan-call-centre-kcc-transcripts-farmers-queries-answers | CSV/API (free API key). The site returned 503 on 15 Dec, so retry. |
| 1.3 | Kaggle mirror (fallback) | https://www.kaggle.com/datasets/daskoushik/farmers-call-query-data-qa | Questions and answers only; smaller. Use if the official sources are down. |

**Scope:** Maharashtra (+1 more state), main crops, latest 2–3 years → aim for 5k–20k clean question-and-answer pairs. Drop answers like "contact KVK" or "weather info given", then group duplicates.

---

## Engine 2: Complaint routing (departments, steps, helplines)

You write this data yourselves, using the official portals below as sources. For each department, store: name, plain description, 15–20 example complaints (several languages, plus Hindi/Marathi typed in English letters), steps, documents to bring, helpline, portal link, and the IDs of the related law sections.

### Helplines and portals (verified)
| Area | Helpline | Portal |
|---|---|---|
| Farmer advice (Kisan Call Centre) | 1800-180-1551 | https://icar.org.in/en/node/2765 |
| PM-Kisan | 155261 / 011-24300606 | https://pmkisan.gov.in |
| Crop insurance (PMFBY) | 14447 | https://pmfby.gov.in |
| Consumer complaints | 1915 or 1800-11-4000; WhatsApp/SMS 8800001915 | https://consumerhelpline.gov.in |
| Free legal aid (NALSA) | 15100 | https://nalsa15100.in |
| Scholarships (NSP) | 0120-6619540 (8 am–8 pm) | https://scholarships.gov.in/nsphelpdesk , grievances: https://nsp.gov.in/grievanceregistration/ |
| Central govt grievances (CPGRAMS) | – | https://pgportal.gov.in |
| Maharashtra grievances (Aaple Sarkar) | – | https://grievances.maharashtra.gov.in/en |

### Helplines still to verify
| Area | Helpline | Portal |
|---|---|---|
| Cyber fraud | 1930 **(verify)** | https://cybercrime.gov.in |
| Emergency | 112 **(verify)** | – |
| Women | 181 **(verify)** | – |
| Children | 1098 **(verify)** | – |
| Senior citizens (Elderline) | 14567 **(verify)** | – |
| MGNREGA wages | state helpline **(verify)** | https://nrega.nic.in **(verify)** |
| Ration / PDS | state helpline **(verify)** | https://nfsa.gov.in **(verify)** |

### Background reading for writing the routes
- CPGRAMS guidelines (covers wrongly routed complaints): https://pgportal.gov.in/Home/Preview/Q29tcHJlaGVuc2l2ZUd1aWRlbGluZXNGb3JIYW5kbGluZ1RoZVB1YmxpY0dyaWV2YW5jZXMucGRm
- RBI BE(A)WARE booklet (fraud patterns): https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx?prid=53372
- Cybercrime advisories: https://cybercrime.gov.in/Webform/Advisory.aspx

### Starting list of departments (~25)
Agriculture office (seeds/fertiliser/pesticide quality) · PM-Kisan · Crop insurance (PMFBY) · Agricultural markets / mandi payments (APMC) · Cooperative bank / crop loan · Bank / Aadhaar linking / DBT failure · Scholarships (NSP / MahaDBT) · Cyber fraud (1930) · Police (FIR, theft, threats) · Consumer forum · Labour office (unpaid wages) · MGNREGA · Ration / PDS · Electricity (MSEDCL) · Water supply · Land records / 7/12 extract (Revenue) · Moneylender harassment (Registrar of Moneylenders) · Women's safety (181) · Child protection (1098) · Senior citizens (14567) · Health (Ayushman Bharat) · Pension (NSAP) · Roads / municipal · Legal aid (NALSA) · **Needs human review** (fallback)

---

## Engine 3: Legal help (central + Maharashtra laws)

### Central acts (download the PDFs from India Code)
India Code, the official repository: https://www.indiacode.nic.in (search the act name, then download the PDF; English, Hindi and some regional versions are available). Legislative Department (official Hindi texts): https://legislative.gov.in

| Priority | Act | Why it matters for citizens and farmers |
|---|---|---|
| ⏸ | Bharatiya Nyaya Sanhita 2023 (BNS) — the PRS PDF is the August 2023 **bill**, whose section numbers differ from the enacted Act (cheating: bill s.316, Act s.318); not cited until the enacted Act is downloaded from India Code | cheating, theft, threats, assault. PDF: https://prsindia.org/files/bills_acts/bills_parliament/2023/Bharatiya_Nyaya_Sanhita,_2023.pdf ; NCERT module: https://ncert.nic.in/pdf/module/New_Laws_2023/BNS68-2023E.pdf |
| ⭐ | BNS ↔ IPC comparison table (BPRD) | show "formerly IPC 420": https://bprd.mha.gov.in/uploads/pdf/COMPARISON%20SUMMARY%20BNS%20to%20IPC%20.pdf |
| ⭐ | BPRD Handbook on BNS | plain explanations: https://bprd.nic.in/uploads/pdf/Final_BNS.pdf |
| ⭐ | Bharatiya Nagarik Suraksha Sanhita 2023 (BNSS) | filing an FIR, Zero FIR, police refusing to register |
| ⭐ | Consumer Protection Act 2019 | defective goods, fake products, refunds |
| ⭐ | Seeds Act 1966 (+ Seeds Rules 1968) | fake or substandard seeds |
| ⭐ | Insecticides Act 1968 | fake pesticides |
| ⭐ | Essential Commodities Act 1955 + Fertiliser (Control) Order 1985 | fake fertiliser, overcharging |
| ⭐ | Code on Wages 2019 | **in force since 21 Nov 2025; replaced the Payment of Wages, Minimum Wages, Bonus and Equal Remuneration Acts.** https://www.labour.gov.in/offerings/schemes-and-services/details/labour-codes-gzNzQzMtQWa |
| ⭐ | Information Technology Act 2000 | identity theft and cheating by impersonation online (s.66C/66D) |
| ◻ | Mahatma Gandhi NREGA 2005 | job card, delayed wages |
| ◻ | National Food Security Act 2013 | ration denied |
| ◻ | Right to Information Act 2005 | getting information from offices |
| ◻ | Protection of Women from Domestic Violence Act 2005 | |
| ◻ | SC/ST (Prevention of Atrocities) Act 1989 | |
| ◻ | Maintenance and Welfare of Parents and Senior Citizens Act 2007 | |
| ◻ | Legal Services Authorities Act 1987 | who gets free legal aid |
| ◻ | Code on Social Security 2020 | unorganised workers |

### Maharashtra state acts
- Law & Judiciary Department, Act List (official consolidated texts, accessible versions): https://lj.maharashtra.gov.in/document-category/act-list/ (English site: https://lj.maharashtra.gov.in/en/)
- India Code state acts section: https://www.indiacode.nic.in (filter State → Maharashtra)

| Priority | Act | Why |
|---|---|---|
| ⭐ | Maharashtra Money-Lending (Regulation) Act 2014 | illegal moneylenders, interest caps, pledged land |
| ⭐ | Maharashtra Land Revenue Code 1966 | land records, 7/12 extract, mutation |
| ⭐ | Maharashtra Agricultural Produce Marketing (Development and Regulation) Act 1963 | mandi payments, traders |
| ⭐ | Maharashtra Right to Public Services Act 2015 **(verify title/year)** | time limits for govt services; ties directly into complaint routing |
| ◻ | Maharashtra Tenancy and Agricultural Lands Act 1948 | tenant farmers |
| ◻ | Maharashtra Co-operative Societies Act 1960 | co-op bank / crop loan disputes |

### Maharashtra acts (English): all 19 on the checklist downloaded, 15 Dec
See `data/raw/laws/MH_ACTS_TO_DOWNLOAD.md` for the list, sources and notes.
- Noted: the Cotton Seeds copy came from https://bombayhighcourt.gov.in/bhc/libweb/legislation/ordins/2008/2008.03.pdf. It is the 2008 Ordinance and a scan, so it is kept in `superseded/`. The text version used is from lj.maharashtra.gov.in.

## Rajpatra (Marathi texts of state acts): checked 15 Dec
- Acts in Marathi are printed in Rajpatra **असाधारण भाग आठ (Part VIII)**; the English text is in **भाग चार (Part IV)**. The archive is https://egazzete.mahaonline.gov.in/Forms/GazetteSearch.aspx (reachable). dgps.maharashtra.gov.in was down.
- Of the 7 Marathi act PDFs downloaded from official sites, **only 1 has usable Unicode text**; 2 use legacy fonts and 4 are scans. See `data/raw/laws/maharashtra_mr/RAJPATRA_INDEX.md`.
- Conclusion: use the **GRs (Unicode Marathi)** as the Marathi corpus and the **English act texts** for the law sections. Param 2 matches across the two languages.

## ⭐ Maharashtra Government Resolutions (GR / शासन निर्णय): best single Marathi source
- Portal: https://gr.maharashtra.gov.in/1145/Government-Resolutions (every department's GRs, Marathi, official)
- Searching by department (विभाग), keyword (महत्वाचा शब्द) or date needs a **captcha**, so a person does the search. No scraping past the captcha.
- PDF links follow a fixed pattern, so a list of GR codes (सांकेतांक क्रमांक) is enough for a bulk download:
  `https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/<code>.pdf`
- Tested on 15 Dec: the text extracts as Unicode Marathi, but some vowel signs ("ि") come out slightly mangled, for example "विभाग" becomes "ववभाग". That's minor for embeddings; mention it in the README.
- Departments to search: कृषी, महसूल व वन, सहकार व पणन, ग्रामविकास, मदत व पुनर्वसन, सामाजिक न्याय, आदिवासी विकास, अन्न व नागरी पुरवठा.
- Keywords to search: पीक विमा, नुकसान भरपाई, कर्जमाफी, अतिवृष्टी, दुष्काळ, शिष्यवृत्ती, सावकार, ७/१२, बियाणे, खते.
- Save to: `data/raw/mh_gr/`. **16 GRs downloaded on 15 Dec**; see `data/raw/mh_gr/GR_INDEX.md` for the codes, dates and topics.
- To find more codes without a captcha, use the Revenue-department GR list (about 2,900 GRs, with official codes): https://www.maharashtracivilservice.org/home/grgovt.php. Other department sites also list their own GRs (Rural Development: https://rdd.maharashtra.gov.in/en/document-category/government-resolutions/ ; Forest: https://mahaforest.gov.in/index.php/Gr/index/).

### Maharashtra Rajpatra (Marathi-only gazette): optional, harder to search
- Directorate of Government Printing (DGPS) e-gazette: http://dgps.maharashtra.gov.in (weekly Rajpatra archive)
- Maharashtra e-Gazette: https://egazzete.mahaonline.gov.in (note the spelling "egazzete")
- All-India state gazettes index: https://egazette.gov.in/StateGazette.aspx
- **Keep only** acts, amendments, rules and notifications about land, moneylending, markets, agriculture, wages and water. Skip appointments, transfers and tenders.
- **Check fonts first:** extract text from 5–6 PDFs. Garbage like "ÃÖÆú¸ü" means a pre-Unicode Marathi font, which needs a rule-based converter. Skip scanned PDFs, because OCR is a model.
- Target: 50–150 relevant notifications and sections.

### Record format for each law section
```
id, act, jurisdiction (Central | Maharashtra), section_no, title,
text_en, text_hi, text_mr (whichever official versions exist),
plain_summary_{en,hi,mr,ta}  ← written by us
example_situations[3–5]      ← written by us, embedded as extra vectors
old_ipc_no (BNS only), source_url, source_pdf_page
```

---

## Evaluation set (we write this)
- 100–150 test questions in English, Hindi, Marathi and Tamil, plus Hindi/Marathi typed in English letters.
- Label each with: the correct department(s), the correct law section(s) and whether a farm-advice answer is expected.
- Include: complaints covering more than one area, out-of-scope questions (should go to "needs review"), negations, very vague complaints, and English questions whose answer exists only in Marathi Rajpatra text.
- Metrics: department top-1 / top-2 accuracy, law section found in the top 3, Rajpatra cross-language top 3, how well repeats are caught, and how often "needs review" is used correctly.

## Design and accessibility
- UX4G Design System 3.0: https://www.ux4g.gov.in (check the licence for non-government use; credit it in the README)
- GIGW 3.0 guidelines: https://guidelines.india.gov.in (manual and validation tools)
- No State Emblem, no "Government of India" branding. Label it clearly as an independent prototype.

## Downloaded so far (15 Dec 2026)
All the files below are text PDFs, so text can be extracted without OCR.

| File | Source |
|---|---|
| laws/central/BNS_2023_PRS.pdf | prsindia.org |
| laws/central/BNSS_2023_NCRB.pdf (includes the BNSS↔CrPC table) | ncrb.mha.gov.in |
| laws/central/Consumer_Protection_Act_2019.pdf | egazette.gov.in |
| laws/central/Seeds_Act_1966.pdf | agriwelfare.gov.in |
| laws/central/Insecticides_Act_1968.pdf | ppqs.gov.in |
| laws/central/Essential_Commodities_Act_1955.pdf | dfpd.gov.in |
| laws/central/Fertiliser_Control_Order_1985.pdf | odishaagrilicense.nic.in (state govt copy) |
| laws/central/Code_on_Wages_2019.pdf | labour.gov.in |
| laws/central/IT_Act_2000_MeitY.pdf | meity.gov.in (**original 2000 text, without the 2008 amendments**: get the updated version before using s.66C/66D) |
| laws/central/Code_on_Social_Security_2020.pdf | labour.gov.in |
| laws/central/VB_G_RAM_G_Act_2025.pdf (**replaced MGNREGA in Dec 2025**; the Hindi header uses a legacy font, but the English body is fine) | prsindia.org |
| laws/maharashtra/MH_Money_Lending_Regulation_Act_2014_text_2023.pdf | lj.maharashtra.gov.in |
| laws/maharashtra/MH_Land_Revenue_Code_1966_text_2025.pdf | lj.maharashtra.gov.in |
| laws/maharashtra/MH_Right_to_Public_Services_Act_2015.pdf | lj.maharashtra.gov.in |
| laws/maharashtra/MH_APMC_Act_1963_reprint.pdf | lj.maharashtra.gov.in |
| laws/maharashtra/MH_Irrigation_Management_by_Farmers_Act_2005.pdf | lj.maharashtra.gov.in |
| laws/maharashtra/MH_Restoration_of_Lands_to_ST_Act_1974.pdf | lj.maharashtra.gov.in |
| laws/maharashtra/MH_Tenancy_and_Agricultural_Lands_Act_text_2025.pdf | lj.maharashtra.gov.in |
| reference/BPRD_BNS_Handbook_corrected.pdf (Hindi parts use the legacy KrutiDev font, so the English text is fine but the Hindi needs conversion) | bprd.mha.gov.in |
| reference/BPRD_BNS_IPC_comparison.pdf | bprd.mha.gov.in |
| reference/BNS_NCERT_module.pdf | ncert.nic.in |
| reference/RBI_BEAWARE_booklet.pdf | csb.bank.in (bank's copy of the RBI booklet) |
| reference/NALSA_15100_user_guide.pdf | nalsa15100.in |

### Still missing
- **Kisan Call Centre dataset:** needs your AIKosh login (or the data.gov.in API key).
- **Marathi Rajpatra:** the e-Gazette portal has a search form, so pick the notifications by hand.
- **Hindi/Marathi versions of acts:** India Code is now a JavaScript app, and direct PDF links return HTML. Download them in a browser.
- **Updated IT Act (with the 2008 amendments):** India Code now redirects old PDF links to its home page, and the MeitY copy of the 2008 amendment is a scan. Not essential, because BNS s.318–319 (cheating, cheating by impersonation) cover the same fraud cases.
- **MGNREGA 2005** was repealed in Dec 2025 and replaced by the VB-G RAM G Act 2025 (downloaded). Treat any old "MGNREGA job card" route as VB-G RAM G.
  - Source of the original act (`1_MGNREGA_Act.pdf`, ~19 MB, historical reference only): https://nregaplus.nic.in/Netnrega/Data/Library/Books/1_MGNREGA_Act.pdf

## Folder layout for downloads
```
data/raw/kcc/              Kisan Call Centre CSVs
data/raw/laws/central/     India Code PDFs
data/raw/laws/maharashtra/ Law & Judiciary Dept PDFs
data/raw/rajpatra/         gazette PDFs
data/raw/reference/        BPRD handbook, comparison table, RBI booklet
data/curated/              departments.json, law_sections.json, eval.jsonl   (written by hand)
```
