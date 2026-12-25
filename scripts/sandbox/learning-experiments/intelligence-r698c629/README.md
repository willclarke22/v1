# MyWay R698c.6.29 • Original curiosity
Private text experiment. Close MyWay apps and run Apply from the project root. Only .myway-patch-backups/intelligence-r698c629 receives new lab files. Archive that folder including any runs to retire it. Do not publish this package or raw results.

## Protocol
The Run launcher defaults to offline checks. For one live round use -Turn t0019 -AuthorizeUSD 0.70. For two together use -Repeats 2 -AuthorizeUSD 1.40. Each round makes nine provider requests with GPT-6.2 Sol high, up to 6000 completion tokens per answer and 2000 for reconstruction. Up to three rounds per launch. Estimates use repository prices and cannot guarantee billing. Do not launch concurrently. Failure stops without retries. Check provider usage and partial files before starting again. Open the saved Review.html again for free.

Write your current aim before viewing answers. This new entry stays in the review and export. For each anonymous answer, describe its main teaching objective in your own words and rate all seven criteria. Use the same underlying curiosity throughout even when answers seem to address different questions. All eight must be complete before reveal. Browser storage is best effort. Download the evidence JSON before closing. Review before sharing. The HTML includes the key. Wording may hint at conditions.

## Conditions
A uses the original message. B uses the follow-up. C uses both learner messages. D adds the earlier spoken reply between them. E uses just the goal previously recorded in R698c.6.28. F adds that goal to the original. G supplies C with a separate tentative description of the unresolved curiosity generated from those two messages alone. H adds permission to explore naturally to C. No scores, notes, current review aim or historical target answer go to the provider. Only E and F receive the recorded goal. G costs and latency include both requests. Request order is randomized within each round with reconstruction immediately before G. Reading order is independently shuffled.

Compare C against A for the effect of adding the follow-up, C against D for the previous reply, A against F for extra goal information, and C against G and H for teaching strategies. E is a benchmark using later information. Look first at the perceived objective, understood intent and whether something clicked. Compare original five ratings out of 25 and full seven out of 35. The prompts ask different questions. These are descriptive comparisons, not proof of causation or a factual accuracy test.

## Fresh cases
Save a UTF-8 JSON file outside the repository. Use four nonempty strings up to 8000 characters each. Use only material suitable for sending to the provider.
```json
{"previousQuestion":"First message","previousAnswer":"Prior reply","question":"Follow-up","goal":"Your learning intention before testing"}
```
Use -Turn fresh -CaseFile "$env:USERPROFILE\Downloads\fresh.json" -AuthorizeUSD 0.70. Longer cases may require more authorization, displayed before requests.
