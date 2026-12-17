# Sahayak: evaluation metrics

We judged the answer the results page actually shows: one question in, one answer out. The rule that picks it is the same as the page's (`frontend/js/views/results.js`).

- **Questions:** 449 in all.
  - 414 come from 18 test questions written in **English and all 22 scheduled languages of India**.
  - 35 are an earlier set in English, Marathi and Hindi.
- **Model:** Param 2 Embedding is the only model used. Each question was embedded once and cached, so re-running makes no model calls.
- **Data:** the same as the live demo.
  - 1,61,785 Kisan Call Centre answers;
  - 62 complaint examples covering 9 departments;
  - 33 central and Maharashtra law sections.

| File | What it holds |
|---|---|
| [`queries.json`](queries.json) | Every test question, its language and script, and what a correct answer must match |
| [`outputs.csv`](outputs.csv) / [`outputs.jsonl`](outputs.jsonl) | One row per question: the language we detected, the register and record shown, its score, whether the complaint section appeared, right or wrong, and timings |
| [`results.md`](results.md) | Every table: by language, by register, where answers went, a question-by-language grid, cut-off sweep, farmer hold-out, speed and the copy check |

To reproduce: `python scripts/evaluate.py`. It writes the three output files. Settings are under `evaluation` in `config.yaml`.

## Headline (414 questions, 23 languages)

| Metric | Result |
|---|---|
| **Need served**: the right answer, or for a complaint, the right office | **81%** |
| Answer correct: the shown answer is exactly what was expected | 70% |
| Shown from the right register (farmer, complaint or law) | 85% |
| Correct record ranked first within the expected register | 80% |
| Correct record in the top 3 within the expected register | 87% |
| Mean reciprocal rank within the expected register | 0.84 |
| Off-topic questions correctly left unanswered | 96% |
| Law answers that also offered the right complaint office | 94% |
| Complaints where the right office was shown | 93% |
| Answerable questions left unanswered | 1% |
| Search time once the question's vector is known (median / 95th percentile) | 26 ms / 30 ms |
| Param 2 call for one question, network included (median / 95th percentile) | 92 ms / 587 ms |

The 35 earlier English, Marathi and Hindi questions are 100% served. All of them rank the right record first (top-1 100%, MRR 1.00), and every off-topic one is left unanswered.

## By register

| Register | Questions | Need served | Answer correct | Right register | Top-1 in register | Top-3 in register |
|---|---|---|---|---|---|---|
| Law | 92 | 92% | 92% | 97% | 95% | 99% |
| Complaint | 138 | 93% | 61% | 65% | 94% | 100% |
| Farmer | 138 | 56% | 56% | 98% | 56% | 66% |
| Off-topic | 46 | 96% held back | – | – | – | – |

**Complaints.** For "less grain from the ration shop" and "the Talathi won't give my 7/12", the law section scores higher than the complaint, so the page shows the law (Essential Commodities Act s.7, MLRC s.155) and lists the right office in its "Register a complaint" section. The **Need served** column counts that as served. **Answer correct** does not, because it counts only the record shown first.

## By language

Stored records are in English, Marathi and Hindi. Questions in the other 20 languages still find them, because Param 2 places all languages in one shared vector space.

| Language | Checked by a speaker | Answer correct | Need served | Top-1 in register | Unanswered | Off-topic held back | Language detected |
|---|---|---|---|---|---|---|---|
| English (en) | yes | 89% | 100% | 100% | 0% | 100% | 100% |
| Bengali (bn) | no | 83% | 94% | 94% | 0% | 100% | 100% |
| Hindi (hi) | yes | 83% | 94% | 94% | 0% | 100% | 100% |
| Dogri (doi) | no, low confidence | 78% | 89% | 88% | 0% | 100% | script only |
| Gujarati (gu) | no | 78% | 89% | 88% | 0% | 100% | 100% |
| Kannada (kn) | no | 78% | 89% | 88% | 0% | 100% | 100% |
| Maithili (mai) | no | 78% | 89% | 88% | 0% | 100% | script only |
| Malayalam (ml) | no | 78% | 89% | 88% | 0% | 100% | 100% |
| Punjabi (pa) | no | 78% | 89% | 88% | 0% | 100% | 100% |
| Telugu (te) | no | 78% | 89% | 88% | 0% | 100% | 100% |
| Urdu (ur) | no | 78% | 89% | 88% | 0% | 100% | 100% |
| Assamese (as) | no | 72% | 83% | 81% | 0% | 100% | script only |
| Konkani (kok) | no | 72% | 83% | 81% | 0% | 100% | script only |
| Marathi (mr) | yes | 72% | 83% | 81% | 0% | 100% | 100% |
| Nepali (ne) | no | 72% | 83% | 81% | 0% | 100% | script only |
| Tamil (ta) | no | 72% | 83% | 81% | 0% | 100% | 100% |
| Kashmiri (ks) | no, low confidence | 67% | 78% | 75% | 6% | 100% | script only |
| Bodo (brx) | no, low confidence | 61% | 72% | 69% | 0% | 100% | script only |
| Odia (or) | no | 61% | 72% | 69% | 0% | 100% | 100% |
| Sanskrit (sa) | no | 61% | 72% | 69% | 0% | 100% | script only |
| Manipuri (mni) | no, low confidence | 56% | 67% | 62% | 6% | 100% | script only |
| Sindhi (sd) | no | 39% | 50% | 50% | 0% | 50% | script only |
| Santali (sat) | no, low confidence | 28% | 33% | 50% | 6% | 50% | no |

**Language detected** is plain code that reads the writing system; no model is involved. It names the exact language for 13 of the 23. Languages that share a script with one we name are reported as that one:
- Dogri, Maithili, Konkani, Nepali, Sanskrit and Bodo as Hindi or Marathi;
- Assamese and Manipuri as Bengali;
- Kashmiri and Sindhi as Urdu.

Santali's Ol Chiki script isn't recognised. Detection only decides which language a record is shown in; it never changes which records are found.

## Other checks

| Check | Result |
|---|---|
| Farmer hold-out: 400 stored questions, each searched with its own record removed. Correct answer is about the same crop, ranked first | 82% |
| The same, same crop and same topic, ranked first / in the top 5 | 62% / 80% |
| Minimum-score sweep, cut-off 0.55 / 0.65 / 0.75: answers correct | 64% / **70%** / 59% |
| The same sweep: off-topic held back | 37% / **96%** / 100% |
| Mean score of correct answers vs wrong answers | 0.788 vs 0.763 |
| Test questions close to a stored complaint example (similarity 0.95 or above) | 0 of 449 (highest 0.949, median 0.673) |

The product uses a 0.65 cut-off for farmer and law answers and 0.60 for complaints. In the sweep, 0.65 gives the most correct answers while holding back 96% of off-topic questions.

## What each metric means

- **Answer correct:** the first thing the page shows is what the question expects. For a farmer answer, the record's crop must match; KCC answers are written differently on every call, so exact text can't be checked. For a complaint, the department must match. For law, one of the listed sections must match. For an off-topic question, nothing must be shown.
- **Need served:** the same, except that a complaint also counts when the right office appears in the "Register a complaint" section under a law answer.
- **Crop and topic correct:** for a farmer answer, the KCC topic (pest control, nutrients, market price and so on) must match as well as the crop.
- **Right register:** the answer came from the expected register (farmer, complaint or law).
- **Top-1 / top-3 in register, MRR:** where the first correct record ranks within the expected register's own list, whatever the page shows first. MRR is the average of 1 divided by that rank, and 0 when the correct record isn't listed.
- **Wrong shown / unanswered:** for questions that have an answer, how often the page showed a wrong one, and how often it showed nothing.
- **Off-topic held back:** questions with no answer in the data (the capital of France, a movie tip) for which the page showed nothing.
- **Complaint offer correct:** for law questions that need a complaint (fraud, threats, dowry), the "Register a complaint" section named the expected office (Cyber Crime or Police).

## Limits, stated plainly

- **Who wrote the questions.** The team wrote all of them, and none were copied from the stored records (see the copy check above). Only English, Hindi and Marathi were checked by speakers. Bodo, Dogri, Kashmiri, Manipuri and Santali are low confidence: their lower scores partly measure our imperfect writing, not the model. Santali was written in Latin letters and converted to Ol Chiki mechanically.
- **Small number per language.** Each language has 18 questions, so one question is about 6 percentage points. Differences between languages under about 12 points are within noise.
- **Weakest farmer questions.** "Termites in sugarcane" is correct in 2 of 23 languages; most get an answer about a different crop's pests. Onion price and wheat fertiliser are correct in 12 of 23.
- **Answer language.** Answers are only in English, Marathi or Hindi, because that is how the records are stored. A Tamil speaker finds the right record but reads it in Marathi or English. Nothing is translated, since no other model is allowed.
- **Vector length.** Vectors are shortened to 512 of Param 2's 2,048 dimensions, which the model card supports. On this test set that gave the same complaint and law scores as 1,024 dimensions, and farmer scores within noise.
