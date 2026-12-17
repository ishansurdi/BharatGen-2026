# Sahayak: evaluation metrics

We judged the answer the results page actually shows: one question in, one answer out. The rule that picks it is the page's own (`frontend/js/views/results.js`).

**909 questions** in **English and all 22 scheduled languages of India**, typed **8 different ways**. Every question called **Param 2 Embedding live**: 959 calls in all, none served from a cache, and none failed.

| File | What it holds |
|---|---|
| [`queries.json`](queries.json) | Every question: its language, script, way of typing, and what a correct answer must match |
| [`outputs.csv`](outputs.csv) / [`outputs.jsonl`](outputs.jsonl) | One row per question: the language we detected, the register and record shown, the score, the margin to the next register, the complaint section, right or wrong, and Param 2 call time |
| [`results.md`](results.md) | Every table: by way of typing, language and register; a question-by-language grid; agreement across languages; cut-off sweep; score calibration; failure analysis; farmer hold-out; model speed and stability |
| [`figures/`](figures) | The three charts below |

To reproduce: `python scripts/evaluate.py`. It needs `PARAM_API_KEY` and takes about 17 minutes, almost all of it waiting on Param 2. Settings are under `evaluation` in `config.yaml`.

## What was tested

- **28 questions in all 23 languages (644).**
  - 10 farmer questions: soybean, cotton, onion price, wheat fertiliser, sugarcane termites, tomato rot, chickpea wilt, paddy spots, chilli leaf curl, a sick cow.
  - 8 complaints: water, electricity, ration shop, garbage, no doctor, 7/12 extract, crop insurance, street lights.
  - 7 law questions: fake bank call, moneylender threats, dowry, unpaid wages, seeds that didn't germinate, a blocked field path, a trader who didn't pay.
  - 3 off-topic questions: the capital of France, a movie tip, a cricket score.
- **The same needs typed the way people really type (230)**, 10 per language:
  - mixed with English words (*"मेरे soybean की leaves yellow हो रही हैं"*);
  - written in Latin letters (*"aaj kandyacha bhav kay ahe"*);
  - two needs in one question (*cotton pest **and** no water in the tap*);
  - a few keywords (*"टमाटर सड़न दवा"*);
  - spelling mistakes with no punctuation;
  - a long story with the question at the end;
  - mixed with Hindi.
- **35 earlier questions** in English, Marathi and Hindi.

**Data:** the same as the live demo.
- 1,61,785 Kisan Call Centre answers;
- 62 complaint examples covering 9 departments;
- 33 central and Maharashtra law sections.

## Headline

| Metric | Result (95% interval) |
|---|---|
| **Need served**: the right answer, or for a complaint, the right office | **73%** (71–76%) |
| Answer correct: the first thing shown is an expected record | 63% (60–66%) |
| Shown from the right register (farmer, complaint or law) | 82% |
| Correct record ranked first / in the top 3 within its register | 72% / 83% (MRR 0.77) |
| Off-topic questions left unanswered | **97%** (90–99%) |
| Answerable questions left unanswered | 2% |
| Law answers that also offered the right complaint office | 94% |
| Same question asked twice: identical vector and identical answer | 50 of 50 (similarity 1.0000) |
| Param 2 call, network included (median / 95th percentile) | 571 ms / 2.6 s |
| Search once the vector is back (median) | 30 ms |

## By register

| Register | Questions | Need served | Top-1 in register | Top-3 in register | Wrong shown |
|---|---|---|---|---|---|
| Law | 222 | **90%** | 92% | 98% | 9% |
| Complaint | 270 | **88%** | 89% | 100% | 11% |
| Off-topic | 72 | **97%** held back | – | – | 3% |
| Farmer | 345 | 46% | 45% | 60% | 51% |

Law and complaint questions are served about 9 times in 10 in every language. Farmer questions are the weak part, covered under "What we saw" below.

## By language

![Need served by language](figures/by_language.png)

Each bar is one language's share of needs served, and the line is its 95% interval. **20 of 23 languages serve 63–98% of needs**, although only English, Hindi and Marathi are in the stored records. The other 20 reach the same records through Param 2's shared vector space; nothing is translated.

Full per-language tables are in [`results.md`](results.md) § 3. They include top-1, MRR, wrong answers, unanswered questions, off-topic held back, mean score and language detection.

## By way of typing

![Need served by way of typing](figures/by_typing.png)

| Way of typing | Need served | Plain questions, same needs |
|---|---|---|
| Spelling mistakes, no punctuation | 96% | 100% |
| Mixed with English words | 93% | 91% |
| Two needs in one question | 85% (one need met) | 89% |
| A few keywords | 57% | 61% |
| Written in Latin letters | 54% | 76% |
| Mixed with Hindi | 52% | 87% |
| Long story, question at the end | 43% | 52% |

Each way of typing covers one or two needs per language, so it is compared with the plain questions for the same needs (right-hand column), not with the overall plain average.

## Can the score be trusted?

![Scores of shown answers and the cut-off sweep](figures/scores_and_cutoff.png)

| Score of the shown answer | Answers | Right |
|---|---|---|
| 0.60–0.70 | 119 | 49% |
| 0.70–0.75 | 180 | 61% |
| 0.75–0.80 | 251 | 71% |
| 0.80–0.85 | 179 | 89% |
| 0.85 and above | 94 | **99%** |

The score is well calibrated: the higher it is, the more often the answer is right. On the right-hand chart, the 0.65 cut-off used by the product is where off-topic questions are almost all held back (97%) and needs served is still at its peak. At 0.60, a third of off-topic questions get through; at 0.70, 16% of real questions go unanswered.

## What we saw

1. **Meaning beats wording for laws and complaints.** For 16 of 28 questions, at least 80% of the 23 languages landed on the same answer. These include the fake bank call, water, no doctor, the blocked path and the trader who didn't pay, each at 96–100% (`results.md` § 6).
2. **Mixing English in does no harm.** *"मेरे soybean की leaves yellow…"* is served 93% of the time, about the same as plain text, because the English crop name matches stored records directly. Spelling mistakes did no harm either (96%).
3. **Latin letters hurt.** *"aaj kandyacha bhav kay ahe"* (Marathi written in Latin letters) is served 54% of the time, against 76% in the language's own script. Romanised onion price is served in only 2 of 23 languages.
4. **Long stories bury the question.** When the need comes after a backstory, the backstory wins: a wheat question that mentions last year's soybean loss gets a soybean answer. This is the weakest way of typing, at 43%.
5. **Two needs in one question get one answer.** 85% of these get one need right, but only 22% get both on the page (an answer plus the right office below it). The page shows one answer and one office, by design.
6. **Farmer answers are the weak spot.** 93% of farmer questions get a farmer answer, but the crop is often wrong: 174 of the 241 failures are a farmer answer about another crop. The KCC data has 1,61,785 short logs across hundreds of crops. Common crops do well (soybean 20 of 23 languages, cotton 17), while chickpea, paddy, chilli and sugarcane don't (1–4 of 23). The most confident wrong answers are wheat questions answered about sorghum or maize fertiliser (score up to 0.87).
7. **Hard to read in some languages.** Santali (34%, in Ol Chiki letters mapped from Latin), Sindhi (53%) and Manipuri (58%) are lowest. In these, both off-topic and real questions drift toward farmer records. Their 95% intervals overlap the middle languages, but the drop is consistent across questions.
8. **The model is stable.** 50 questions asked twice returned identical vectors and identical answers. All 959 calls succeeded. One call took 51 s because of retries on the API side, while the median was 0.57 s.

## What each metric means

- **Need served:** the first answer shown is what the question expects. For a complaint, the right office also counts when it appears in the "Register a complaint" section under a law or farmer answer. For an off-topic question, nothing must be shown.
- **Answer correct:** the first answer shown matches exactly what was expected:
  - farmer answers: the record's crop;
  - complaints: the department;
  - law: one of the listed sections;
  - two-need questions: either need.

  KCC answers are worded differently on every call, so farmer answers are judged by crop.
- **Right register:** the answer came from the expected register: farmer, complaint or law.
- **Top-1 / top-3, MRR:** where the first correct record ranks within the expected register's own list, whatever the page shows first. MRR is the average of 1 divided by that rank.
- **Off-topic held back:** questions with no answer in the data for which the page showed nothing.
- **95% interval:** the Wilson score interval for a proportion. With 38 questions per language, an interval is about ±14 points.

## Limits

- **Who wrote the questions:** the team, without copying stored records. Santali was written in Latin letters and mapped mechanically to Ol Chiki. Bodo, Dogri, Kashmiri and Manipuri wording may read stiffly to native speakers.
- **Sample size:** each language has 38 questions and each way of typing 23–46. Differences between languages under about 15 points are within noise.
- **Detection:** language detection reads the script, without a model. It names the exact language for 13 of 23 and the script for 22 of 23 (Ol Chiki isn't recognised). It only decides which language a record is shown in, never which records are found.
- **Answer language:** answers are shown in English, Marathi or Hindi, because the records are stored that way. Nothing is translated, since Param 2 Embedding is the only model allowed.
- **Speed:** Param 2 call times depend on the API's load on the day. In this run the median was 571 ms; in an earlier run it was 92 ms.
