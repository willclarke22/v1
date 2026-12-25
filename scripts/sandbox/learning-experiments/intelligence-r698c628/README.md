# MyWay R698c.6.28 • Pedagogical reasoning
Private text study. Run from the project root. Close MyWay apps for installation. The Apply script runs offline checks and installs into .myway-patch-backups/intelligence-r698c628. Earlier labs and live code are unchanged. Archive this folder with its results to retire it.

## Run
The Run script defaults to offline checks. Use -Turn t0019 -AuthorizeUSD 0.70 for one paid round. For two rounds together use -Repeats 2 -AuthorizeUSD 1.40. One to three rounds per invocation. Eight separate requests per round, randomized within each round, with independent shuffling for review. GPT-6.2 Sol high, 6000 maximum completion tokens per response. The local reservation uses repository prices. Actual billing depends on the provider. No automatic retries. Do not run concurrently. Check usage after failure before starting again. Partial results stay private. Reopen Review.html for free instead of launching again.

## Design
A/B minimal, C/D conversational, E/F mental model, G/H discovery. The first of each pair receives the two exact learner turns. Its partner also receives the intervening spoken lesson as an assistant turn. No saved learner assessment, explicit goal, prior scores or target answer enters a request. Earlier dialogue means this two-turn exchange only. The review goal is local. The local HTML contains the key, so avoid inspecting its source until finished. Familiar phrasing may hint at a condition.

Rate each item 1–5. Write down the moment an idea became clear or confusing. Lock all ratings before reveal. Browser storage is best effort. Download the JSON before closing. The export contains personal text. Raw requests stay in the run folder.
Compare paired differences in the five original ratings summed out of 25. The two new ratings measure a perceived breakthrough and natural progression separately. The 35-point total is descriptive. Positive differences favor including the prior answer. Repeats measure response variability for a single reader. A difference alone cannot distinguish anchoring from useful context, prompt length, missing references or chance. Recheck accuracy separately.

## New topic
Save a UTF-8 JSON file outside the repo with three nonempty strings (up to 8000 characters each). Use an actual earlier exchange and a follow-up on a different subject.
```json
{"previousQuestion":"First learner message","previousAnswer":"Previous reply","question":"New follow-up"}
```
Run with -Turn fresh -CaseFile "$env:USERPROFILE\Downloads\fresh.json" -AuthorizeUSD 0.70. Only use text suitable for sending to the provider. A longer case may require a larger reservation. The runner prints it before requests. Pick fresh cases before looking at results, including follow-ups that stand alone and ones that rely on earlier wording.
