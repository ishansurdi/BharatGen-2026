# Sahayak

**One search box for a farmer's question, a complaint, or a legal problem, in any of India's 22 scheduled languages or English.**

Built for **BharatGen Embeddathon 2026**, Problem Statement 1, Techfest 2026-27, IIT Bombay. **Param 2 Embedding is the only AI model inside it.**

| | |
|---|---|
| **Live demo** | https://ishansurdi-sahayak.hf.space |
| **Code** | https://github.com/ishansurdi/BharatGen-2026 |
| **Evaluation** | [`eval/README.md`](eval/README.md) (metrics and charts) · [`eval/results.md`](eval/results.md) (every table) · [`eval/outputs.csv`](eval/outputs.csv) (every answer) |
| **Data sources** | [`DATA_SOURCES.md`](DATA_SOURCES.md) |

> **Independent prototype.** Sahayak is not a government website and is not affiliated with any government department. It does not use the State Emblem. Helplines and portals it shows are public information; always confirm with the office concerned.

---

## Contents

1. [The problem](#1-the-problem)
2. [Vision and scope](#2-vision-and-scope)
3. [What Sahayak does](#3-what-sahayak-does)
4. [Results at a glance](#4-results-at-a-glance)
5. [How it works](#5-how-it-works)
6. [Every Param 2 model call](#6-every-param-2-model-call)
7. [Data](#7-data)
8. [Engineering decisions](#8-engineering-decisions)
9. [How we built it](#9-how-we-built-it)
10. [Run it yourself](#10-run-it-yourself)
11. [Repository layout](#11-repository-layout)
12. [Rules compliance](#12-rules-compliance)
13. [Credits and acknowledgements](#13-credits-and-acknowledgements)

---

## 1. The problem

A farmer in Vidarbha whose soybean leaves are turning yellow, a family whose village tap has run dry for ten days, and a woman whose bank account was emptied after a fake KYC call all have the same three problems:

- **The answer exists, but in another language.** Kisan Call Centre experts have answered millions of farm questions, but in English logs. Laws are published in English. The person asking writes in Marathi, Hindi, Tamil or Santali, often mixing in English words or typing in Latin letters.
- **They don't know which door to knock on.** Water, electricity, ration, land records, cyber fraud and police each have their own office, helpline and portal. A complaint sent to the wrong office goes nowhere.
- **They don't know their rights.** That a moneylender's men threatening your family is an offence under the Maharashtra Money-Lending Act, or that a fake-seed seller owes compensation, is written down but not where people look.

The Embeddathon asks for a product that **finds and shows the right existing content across languages, without generating any text**, using only Param 2 Embedding.

## 2. Vision and scope

**Vision.** One plain search box, in the asker's own language and typing habits, that returns **the one answer that helps**: a real expert answer, the right office with its helpline, or the law section that protects them in plain words. Every answer comes from a real record, never from a machine writing new text.

**In scope (this prototype).**

| Area | What it covers |
|---|---|
| **Farmers** | 1,61,785 Kisan Call Centre questions and expert answers from Maharashtra (2024–2026) |
| **Complaints** | 9 departments: agriculture, water, electricity, food and civil supplies, health, panchayat, revenue, police, cyber crime. Each has a description, helpline and portal |
| **Law** | 33 sections from 14 central and Maharashtra acts, in plain words: BNS, BNSS, IT Act, Consumer Protection, Seeds, Insecticides, Essential Commodities, Code on Wages, Money-Lending, Land Revenue Code, Right to Public Services, APMC, Black Magic Act, Cotton Seeds Act |
| **Languages** | Questions in English and all 22 scheduled languages, tested. Answers are shown in English, Marathi or Hindi, as the records are stored |
| **Users** | Rural Maharashtra first: farmers, village residents, farm labourers |

**Out of scope, by design.**
- **Generating or translating text.** That would need a second model, which the rules forbid.
- **Filing to real government systems.** The department board is a demo of routing, not a live grievance portal.
- **Legal advice.** Sahayak shows what the law says and where to go; it does not advise on a specific case.

## 3. What Sahayak does

> **[Diagram 1: System overview]**: *to be added*
> `docs/diagrams/01-system-overview.png`
>
> ![System overview](docs/diagrams/01-system-overview.png)

**Search.** One box. Sahayak searches all three collections at once and shows **one answer**:

| The question is about… | The page shows |
|---|---|
| A crop, a pest, a price, livestock | The closest Kisan Call Centre expert answer, with the crop and topic |
| A public service that failed | The right department, what it handles, its helpline and portal, and a button to file the complaint |
| A wrong done to the person | The law card: act, section number, central or Maharashtra, and a plain-words summary. Underneath is **"Register a complaint"**, naming the office to go to (Cyber Crime and 1930 for fraud, Police for threats) |
| Nothing we hold (cricket scores, a movie tip) | Nothing. Sahayak says it has no confident answer rather than guess |

**Department board.** Filed complaints are routed to departments live, with an animated routing view and a decision log. It also shows:
- **repeat detection:** a complaint 90% similar to a recent one is flagged as a repeat;
- **emerging issues:** unrouted complaints more than 75% alike are grouped for review.

**Languages.** The page interface is available in English, Marathi and Hindi. Questions can be in any language.

## 4. Results at a glance

**909 test questions** in **English and all 22 scheduled languages**, typed **8 ways**:
- plain;
- mixed with English;
- in Latin letters;
- two needs in one question;
- keywords;
- typos;
- long stories;
- mixed with Hindi.

Every question was sent to **Param 2 live**, with no cache, and judged on **the one answer the page actually shows**.

| What we measured | Result |
|---|---|
| Law questions: need served | **90%** |
| Law questions: correct section in the top 3 | **98%** |
| Complaints: right office in the top 3 | **100%** |
| Complaints: need served | **88%** |
| Law and complaint questions served, by language | **80% or more in 21 of 23 languages** |
| Off-topic questions correctly left unanswered | **97%** |
| "Register a complaint" names the right office (fraud, threats, dowry) | **94%** |
| Questions with spelling mistakes and no punctuation: need served | **96%** |
| Questions mixing English words into an Indian language: need served | **93%** |
| Answers scoring 0.85 or more that were right | **99%** |
| Earlier English, Marathi and Hindi set (35 questions): need served | **100%** |
| Stored farmer questions (400, own record removed): same crop ranked first | **82%** |
| Same question asked twice: identical answer | **100%** (50 of 50) |
| Param 2 calls that failed | **0 of 959** |
| Search time once the vector is back (median) | **30 ms** over 1,61,880 records |

**Full results,** including where Sahayak is weaker (farmer answers for less common crops, romanised and long questions), with 95% intervals, per-language tables and failure analysis: **[`eval/README.md`](eval/README.md)** and **[`eval/results.md`](eval/results.md)**.

## 5. How it works

### Build time: turn records into vectors, once

> **[Diagram 2: Build pipeline]**: *to be added*
> `docs/diagrams/02-build-pipeline.png`
>
> ![Build pipeline](docs/diagrams/02-build-pipeline.png)

1. **Clean** (`scripts/prepare_kcc.py`, no model):
   - 3,60,071 raw KCC records go in.
   - Calls with no content are dropped: weather-only, disconnected, test calls, and very short questions or answers.
   - Each record keeps its crop, query type and question; each distinct answer gets a key.
   - 1,61,785 records come out.
2. **Write** (by hand): the department examples and the law sections.
   - **Complaints:** 62 example complaints, each labelled with its department.
   - **Law sections:** the official act text, a plain-words summary, and 3 example situations in English, Marathi and Hindi.
3. **Embed** (`scripts/build_index.py`, Param 2):
   - Every text is sent in batches of 32, with no instruction (the model card's rule for documents).
   - Saved in parts of 2,000, so a failed build resumes where it stopped.
4. **Store:** vectors are L2-normalised and saved as float16 (half the size), with an "owner" array mapping each vector back to its record.

### Query time: one model call, three searches, one answer

> **[Diagram 3: Query flow]**: *to be added*
> `docs/diagrams/03-query-flow.png`
>
> ![Query flow](docs/diagrams/03-query-flow.png)

1. **Embed the question.** One Param 2 call with the query instruction *"Retrieve text based on user query."*
2. **Shorten to 512 dimensions.** Param 2 is a Matryoshka model: its leading 512 numbers carry almost all the meaning (see § 8). Stored vectors are shortened the same way and re-normalised.
3. **Search all three engines with the same vector.** Each engine is one class (`backend/engine.py`) configured from `config.yaml`. Each one:
   - takes the 50 nearest vectors by dot product;
   - groups them by answer, department or section;
   - scores each group (best match, or mean of the best 3 for departments);
   - marks itself confident only above its cut-off: farmer 0.65, complaint 0.60, law 0.65.
4. **Guess the question's language** with plain code (§ 8). Among equally close farmer answers, one in the asker's language goes first.
5. **Pick the one answer** (the same rule in `frontend/js/views/results.js` and in the evaluation; Diagram 4).

### Choosing what to show

> **[Diagram 4: Answer decision]**: *to be added*
> `docs/diagrams/04-answer-decision.png`
>
> ![Answer decision](docs/diagrams/04-answer-decision.png)

- **No engine confident:** show "no confident answer". This is how off-topic questions are held back (97%).
- **Otherwise:** show the highest-scoring confident engine's best record.
- **Law first:** if a law section scores 0.75 or more, the law card leads even when an office scored slightly higher. Someone defrauded needs to know it is a crime, *then* where to report it.
- **Register a complaint:** when the answer is a law or farmer answer and the complaint engine is also confident, its department appears underneath, with helpline and portal. So a fraud question gets both the IT Act section and Cyber Crime (1930).

### Deployment

> **[Diagram 5: Deployment]**: *to be added*
> `docs/diagrams/05-deployment.png`
>
> ![Deployment](docs/diagrams/05-deployment.png)

| Part | Where |
|---|---|
| App | Docker container on a **Hugging Face Space** (`ishansurdi/sahayak`): FastAPI and uvicorn, serving the API and the static frontend from one process |
| Vectors and records | A private **Hugging Face storage bucket** mounted at `/data`: 512-dim float16 vectors (farmer 166 MB) and gzipped KCC records (22 MB). The start script links them in and unzips them |
| Filed complaints | Appended to `/data/state/board.jsonl` and replayed at start, so the board survives restarts |
| Model | Param 2 Embedding API. The key is a Space secret, never in code |
| Abuse guard | 30 requests per minute per visitor (`api.rate_limit`), so a public demo cannot drain API credits |

## 6. Every Param 2 model call

**Param 2 Embedding is the only model.** All calls go through one class, `backend/embedder.py` (`Embedder`), the only file that talks to a model. Endpoint `POST /v1/embeddings`, model `param2-embedding`.

| # | When | Where in the code | What is embedded | Instruction | Calls |
|---|---|---|---|---|---|
| 1 | Build, once | `scripts/build_index.py farmer` → `Embedder.embed` | Each KCC farmer question | none (document) | 1,61,785 texts, in batches of 32 |
| 2 | Build, once | `scripts/build_index.py complaint` → `Embedder.embed` | Each example complaint | none | 62 texts |
| 3 | Build, once | `scripts/build_index.py legal` → `Embedder.embed` | Each law section's official text, summary and example situations | none | 231 texts (33 sections) |
| 4 | Every search | `POST /api/search` → `SearchService.search` → `Embedder.embed_query` | The user's question | "Retrieve text based on user query." | 1 per search |
| 5 | Filing a complaint | `POST /api/complaints` → `SearchService.file_complaint` → `Embedder.embed_query` | The complaint text | same | 1 per complaint |
| 6 | Evaluation only | `scripts/evaluate.py` | Each test question, plus 50 asked twice | same | 959 per run, live, no cache |

That is all. There is no other model anywhere:
- **no translation:** a Tamil question reaches Marathi and English records through Param 2's shared vector space;
- **no re-ranker:** ranking is dot products and arithmetic on Param 2 vectors;
- **no speech or OCR model.**

Language detection, grouping, cut-offs and the answer rule are plain code that runs alongside every Param 2 search, as the organisers' guidance allows.

**Caching.** The live product keeps up to 4,096 recent query vectors in memory (`model.query_cache_size`), so a repeated question doesn't spend credits twice. The evaluation clears this cache before every question.

## 7. Data

| Data | Source | Licence / basis | Size used |
|---|---|---|---|
| Kisan Call Centre questions and answers, Maharashtra, 2024–2026 | [data.gov.in](https://www.data.gov.in/resource/kisan-call-centre-kcc-transcripts-farmers-queries-answers) / [AIKosh](https://aikosh.indiaai.gov.in/home/datasets/details/kisan_call_centre_kcc_transcripts_of_farmers_queries_and_answers.html), Ministry of Agriculture & Farmers Welfare | Government Open Data Licence – India | 1,61,785 records after cleaning |
| Central acts (BNS, BNSS, IT Act, Consumer Protection, Seeds, Insecticides, Essential Commodities, Code on Wages) | [India Code](https://www.indiacode.nic.in), MHA, ministry websites | Copyright Act s.52(1)(q): acts published with original commentary | 20 sections |
| Maharashtra acts (Money-Lending, Land Revenue Code, Right to Public Services, APMC, Black Magic, Cotton Seeds) | [Law & Judiciary Department, Maharashtra](https://lj.maharashtra.gov.in) | as above | 13 sections |
| Plain-words summaries, example situations, complaint examples, department descriptions | Written by the team for this project | Apache-2.0, with the code | 33 summaries, 62 complaints, 9 departments |
| Helplines and portals | Official portals: cybercrime.gov.in, pmfby.gov.in, consumerhelpline.gov.in, pgportal.gov.in, grievances.maharashtra.gov.in and others | Public information | 9 departments |

Every source and link is listed in [`DATA_SOURCES.md`](DATA_SOURCES.md). Datasets under non-commercial licences were avoided, as the organisers advised.

## 8. Engineering decisions

| Decision | Why | Evidence |
|---|---|---|
| **One model, one gateway class** | A hidden model call disqualifies. One file (`backend/embedder.py`) makes every call easy to audit | § 6 |
| **Retrieve, never generate** | Every answer is a real expert answer, office or law section, traceable to its source | – |
| **One `Engine` class, three configs** | Farmer, complaint and law search differ only in corpus, grouping and cut-off, all in `config.yaml`. A new register is a config block, not new code | `backend/engine.py` |
| **Every setting in one file** | Cut-offs, dimensions, rate limits and evaluation settings live in `config.yaml` (backend) and `frontend/js/config.js` (page). Nothing is hard-coded | – |
| **512 of 2,048 dimensions** | Param 2 is trained Matryoshka-style. Our tests: farmer hold-out 67.5% at 2,048, 67.0% at 1,024, 67.8% at 512. 4× less memory and upload, same quality | build-time check |
| **float16 on disk, float32 in memory** | Half the storage. NumPy float16 maths is about 6× slower, so vectors are widened once at load | `config.yaml` → `storage`, `search` |
| **Per-engine cut-offs** | Real farm questions score 0.69+ and off-topic ones 0.52–0.62. At 0.65, off-topic questions are held back 97% of the time while needs served stays at its peak | `eval/results.md` § 7 |
| **Law first at 0.75** | For fraud, threats and dowry, people must first know it's a crime, then where to go. Both appear on one page | § 5 |
| **Language by script, in plain code** | A language model would break the one-model rule. Script ranges plus Marathi and Hindi word lists decide which language a record is shown in. Detection never changes which records are found | `backend/language.py` |
| **Same rule in page and evaluation** | The evaluation reads `lawFirstAt` and the engine order from `frontend/js/config.js` and judges exactly what users see | `scripts/evaluate.py` → `ResultsPage` |
| **Resumable builds** | 1,61,785 texts are embedded in saved parts of 2,000, so a dropped connection never restarts the build | `scripts/build_index.py` |

## 9. How we built it

**16 December, before 6 pm: plan only.**
- Read the Param 2 model card. Took from it the query instruction, the Matryoshka dimensions and dot-product similarity.
- Chose three registers rural users actually need.
- Listed and checked every data source ([`DATA_SOURCES.md`](DATA_SOURCES.md)).
- Asked the organisers what counts as a model, what text may be static, and which licences are allowed.

**16 December, from 6 pm: build.**
1. Cleaned the KCC data and wrote the law sections and complaint examples.
2. Wrote one search engine and the single Param 2 gateway; embedded complaints and law first (small and fast), then 1,61,785 farmer questions in resumable parts.
3. Built the frontend: plain HTML, CSS and ES modules, no build step. It follows UX4G and GIGW 3.0 guidance, with an English, Marathi and Hindi interface.
4. Tuned cut-offs on measured scores and added law-first with "Register a complaint" after testing fraud questions.

**17 December: deploy and measure.**
1. **Deployment.**
   - Shortened vectors to 512 dimensions after measuring no loss; this cut the upload from 780 MB to 180 MB.
   - Deployed to a Hugging Face Space, with a storage bucket for data and a rate limit.
2. **First evaluation: 449 questions in 23 languages.** It found a real bug: the Devanagari sentence end "।" is also used by Bengali, Odia and Punjabi, so those were detected as Marathi. After the fix, they are detected correctly 100% of the time.
3. **Extended evaluation: 909 questions.**
   - Added realistic typing: code-mixing, Latin letters, two needs in one question, typos and long stories.
   - Param 2 is called live, with 95% intervals, calibration, failure analysis and a stability check.

**Things we tried and set aside.**
- **Neighbour re-search:** the query is moved toward its nearest records and searched again. It's built and configurable (`search.neighbours`) but off (`weight: 0.0`), because it didn't improve the hold-out.
- **A second farmer index of embedded answers:** supported (`extra_indexes`) but not built, to save API credits.

> **[Diagram 6: Evaluation pipeline (optional)]**: *to be added*
> `docs/diagrams/06-evaluation.png`
>
> ![Evaluation pipeline](docs/diagrams/06-evaluation.png)

## 10. Run it yourself

**Needs:**
- Python 3.11+;
- a Param 2 API key;
- the Kisan Call Centre files for Maharashtra (see [`DATA_SOURCES.md`](DATA_SOURCES.md)) in `data/raw/kcc/`.

```powershell
pip install -r requirements.txt
```

Give the key through the environment, or as a `PARAM_API_KEY=...` line in `keys.txt` (git-ignored). Never commit it.

```powershell
$env:PARAM_API_KEY = "<your key>"
```

Prepare data and build the indexes. This step makes Param 2 calls; the farmer index is about 1,61,785 texts.

```powershell
python scripts/prepare_kcc.py
python scripts/build_index.py complaint legal farmer
python scripts/build_insights.py
```

Start the app, then open http://localhost:8000.

```powershell
uvicorn backend.api:app --port 8000
```

Run the tests and the evaluation. The evaluation makes about 960 live Param 2 calls and takes around 17 minutes.

```powershell
python -m pytest -q tests
python scripts/evaluate.py
```

**Deploy (Hugging Face Space).**
1. Create a Docker Space and add `PARAM_API_KEY` as a secret.
2. Mount a storage bucket at `/data` holding `vectors/` (512-dim float16) and `clean/farmer.jsonl.gz`.
3. Upload `Dockerfile`, `requirements.txt`, `config.yaml`, `backend/`, `frontend/`, `data/curated/`, `deploy/start.sh`, and `deploy/space-README.md` as `README.md`. The container listens on port 7860.

**API.**

| Endpoint | Does |
|---|---|
| `POST /api/search` `{"text": "..."}` | Detected language and the top results of each engine, with scores and evidence |
| `POST /api/complaints` `{"text": "..."}` | Routes a complaint onto the department board |
| `GET /api/board` | Board state: counts per department, review queue, emerging issues, decision log |
| `GET /api/health` | Records loaded per engine |

## 11. Repository layout

```
backend/
  embedder.py         the only code that calls a model (Param 2 Embedding)
  engine.py           one search engine class; behaviour comes from config
  vector_index.py     loads vectors, shortens to 512, nearest-neighbour search
  corpus.py           loads records and the texts to embed
  search_service.py   one embedding per question, sent to every engine
  language.py         language by script and word lists (plain code)
  complaint_board.py  routing, repeat detection, grouping, saved board
  api.py              FastAPI app, rate limit, serves the frontend
  config.py           reads config.yaml
frontend/             HTML, CSS and ES modules, no build step; config.js holds page settings
scripts/
  prepare_kcc.py      cleans raw Kisan Call Centre records
  build_index.py      embeds each corpus once (resumable)
  build_insights.py   counts for the home page charts (no model)
  evaluate.py         the full evaluation (live Param 2 calls)
data/curated/         law sections, complaint examples, departments (hand-written)
eval/                 test questions, outputs, results, charts
deploy/               Space start script and Space README
tests/                pipeline tests
config.yaml           every backend setting
DATA_SOURCES.md       every data source and link
```

## 12. Rules compliance

| Rule | How Sahayak meets it |
|---|---|
| Param 2 Embedding is the only AI model | One gateway class; every call is listed in § 6. No translation, re-ranker, LLM, speech or OCR model |
| Retrieve and show, never generate | Every answer is a stored record: a KCC answer, a department, or a law section with its source |
| At least 2 languages | Interface in English, Marathi and Hindi. Questions tested in English and all 22 scheduled languages |
| Not an official site | "Independent prototype" on every page; no State Emblem, no government branding |
| API key safety | The key lives in the environment, a git-ignored file, or a Space secret, never in code. Public demo calls are rate-limited |
| Credit every source | § 7 and § 13, [`DATA_SOURCES.md`](DATA_SOURCES.md) |
| README lists every model call and includes evaluation | § 6 and § 4, [`eval/`](eval) |

## 13. Credits and acknowledgements

**Built by:** [@ishansurdi](https://github.com/ishansurdi) <!-- add team members' names here -->

**Model:** **Param 2 Embedding** (`bharatgenai/Param2-Embedding-1.4B`) by **BharatGen**, the Government of India's initiative for sovereign multilingual AI, accessed through the BharatGen API provided for the Embeddathon.

**Event:** **BharatGen Embeddathon 2026**, Techfest 2026-27, **IIT Bombay**. Thanks to the BharatGen team for the workshop, the model card, and answering our questions during the build.

**Data:**
- Kisan Call Centre transcripts: Department of Agriculture & Farmers Welfare, Government of India, through data.gov.in and AIKosh (IndiaAI).
- Act texts: India Code (Legislative Department), Ministry of Home Affairs, and the Law & Judiciary Department of the Government of Maharashtra.
- Helplines and portals: the official portals listed in [`DATA_SOURCES.md`](DATA_SOURCES.md).

**Design guidance:** UX4G Design System (ux4g.gov.in) and the Guidelines for Indian Government Websites (GIGW 3.0), used as accessibility and usability guidance only.

**Open-source software:**
- [FastAPI](https://fastapi.tiangolo.com) and [Uvicorn](https://www.uvicorn.org): API server.
- [NumPy](https://numpy.org): vector search.
- [PyYAML](https://pyyaml.org): configuration.
- [Requests](https://requests.readthedocs.io): HTTP client.
- [pytest](https://pytest.org): tests.
- [Matplotlib](https://matplotlib.org): evaluation charts.
- [Hairline](https://www.npmjs.com/package/@lucasmarkes/hairline) by Lucas Markes: isometric line figures.
- [Mukta](https://fonts.google.com/specimen/Mukta) typeface by Ek Type: SIL Open Font License.
- [Hugging Face Spaces](https://huggingface.co/spaces): hosting.

**Licence:** code and team-written content are released under **Apache-2.0** (see [`LICENSE`](LICENSE)). Act texts and KCC data remain under their original terms, listed above.
