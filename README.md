# Clayform

An interactive design experiment in which a person teaches a Bayesian preference model what they like about ceramic vessels. Each choice changes what the system asks next. The person can challenge the estimate, isolate a feature and reshape the result.

[Describe a form](https://www.nabil.se/research/clayform/index.html#design) · [Open the studio](https://www.nabil.se/research/clayform/index.html) · [Compare two methods](https://www.nabil.se/research/clayform/index.html#study) · [Try manual controls](https://www.nabil.se/research/clayform/index.html#guided)

## Try it in two minutes

Open the standalone `Clayform.html` for a quick demo. To work on the source, open `dist/index.html` in a recent browser or serve the contents of `dist/` on a static host. The studio, offline examples and study run in the browser without an account or model download. Drag the vessel to rotate it. The left and right keys also rotate a focused canvas.

1. Choose between the terracotta and cobalt forms with A or B. Open **Model** and look at the estimates. There is very little evidence after a single choice.
2. Select **Opening**. Both alternatives now share every other parameter. Pick a mouth width. Explore a few more pairs.
3. Reopen **Model** and switch an earlier vote. The system replays the choices and revises its estimates. Skipping adds no evidence. Undo restores the previous pair.
4. After eight votes, the suggested shape appears next to a random shape in the same colour, with placement randomised. Choose or skip before the reveal. This comparison never updates training.
5. Adjust five sliders and six finishes. Save a piece, export an OBJ mesh or download your session as JSON.

The local collection and current session are kept in browser storage when available. They stay on the device until cleared. Visiting another origin will create a separate collection. The study record can reveal preferences. Export and share it deliberately.

## Design with words

[Open Describe a form](https://www.nabil.se/research/clayform/index.html#design) and try “Make it taller with a narrower opening and a jade glaze.” Choose **Send to DeepSeek** to translate the description into proposed edits. Rotating either vessel lets you inspect the shoulder and opening. Uncheck **Finish** to keep the original colour, then move **Shape strength** to compare subtle and pronounced changes.

**Apply preview** commits the changes. **Undo** backs out one edit. Save the result to your collection or export an OBJ. When opened from the editor, applying a preview updates your manual design. When opened directly, the tool starts with a reference vessel. The three labelled offline examples are fixed presets.

### Refine a design over several turns

1. Open [Describe a form](https://www.nabil.se/research/clayform/index.html#design). Apply the **Tall jade** example. The opening changes from 54 to 30 on the design scale.
2. Select **Hold** beside Finish. Try “Halve the last change to the opening, keep the color and add a little twist.” The proposed opening should move halfway back to 42. Check the preview and explanation before applying it.
3. Select an earlier thumbnail and make another edit. You can compare versions, start a different branch and follow its parent with **Undo**. **Redo** retraces an undo until you select a different path. Saving a form preserves its geometry and glaze. Closing the window clears the revision history and holds.

Each version records the request, its starting point and the actual changes. Explanations use the controls and the geometry settings. They identify held features, skipped edits and changes clipped at the limit. The numbers are normalized design controls on a scale of 0–100. They are not physical dimensions.

**Half as much**, **Repeat** and **Reverse** also work offline. At 100% strength, the first two act on the preceding shape changes. Reverse also restores the earlier glaze unless held. A hold protects a feature from a new proposal. Selecting an existing version always restores that version in full.

### How it works

The same five controls govern the mesh, preference model and suggested edits. DeepSeek proposes an integer step from −3 to +3 per axis and an optional finish. For follow-ups it can return a relative instruction for individual features. The browser resolves each against the actual difference from the selected version’s parent after exclusions, scaling and clipping. A step at 100% changes the normalized coordinate by 0.12. The browser clips each coordinate to the range 0–1, preserves excluded features and generates both meshes locally. Moving the slider always recomputes from the same starting form.

Only a description you choose to send goes through the site to DeepSeek via OrcaRouter. Leave personal information out. The model receives no saved pieces, votes, study records or mesh files. The two-round pilot does not use this assistant. The effect of these language controls has not been evaluated with participants.

The hosted edition opts in with `data-planner="deepseek"` on the root element and a same-origin [server handler](https://github.com/nabilalharethi/portfolio/blob/main/src/lib/research-ai.server.ts) at `/api/research/ai`. Credentials stay on the server. An unavailable service leaves offline examples usable.

## Research question

Can a model predict previously unseen visual preferences more accurately when it selects informative comparisons, and how can a person correct its assumptions?

### The model

A hypothesis is an ideal point in a five-dimensional design space and one preferred colour. The axes encode relative height, shoulder height, opening width, rib density and twist. Each of the 720 candidate profiles starts with equal mass. These profiles are synthetic samples and have no association with real people.

The utility of a design is a bonus of 0.66 for a colour match minus weighted squared distance to the five ideal coordinates. The distance weights are 1.35, 0.80, 0.90, 0.70 and 1.05. The probability of choosing A is the logistic function of 3.2 times the difference in utility between A and B. These are implementation assumptions. The code updates the entire discrete posterior after each vote.

After the shared opening question, the default policy considers 64 pairs per step. It draws candidate designs from the posterior and includes controlled variations. It maximises the difference between the entropy of the average predicted answer and the average answer entropy across profiles. This mutual information criterion favours pairs on which plausible profiles disagree. A manual feature request overrides the policy for one question.

The proposal minimises posterior expected loss under this model by using the weighted mean for each continuous coordinate and the most probable finish. The bands in the interface are one posterior standard deviation on each side of the estimate, clipped to the design range. They describe uncertainty under the chosen model. They have no guaranteed empirical coverage.

### Reproduce the benchmark

Use Node.js 22 or later. The reference run used Node.js 24. No package installation is required.

```sh
node --test tests/check.js tests/study.js tests/design.js tests/revisions.js
node experiments/compare.js
```

The second command regenerates `experiments/trials.csv` and `experiments/summary.json` using fixed seeds.

| Policy | Mean agreement on unseen pairs | Mean utility gap, lower is better |
|---|---:|---:|
| Same opener, then seven adaptive questions | 76.71% | 0.484 |
| Same opener, then seven uniformly random pairs | 72.69% | 0.613 |

The simulation uses 120 matched synthetic tastes sampled independently of the finite hypothesis set. Both policies receive eight noisy choices from each simulated taste. They use the same opener and matched random draws for training responses. Each is evaluated on 80 fresh pairs per taste. Agreement measures whether the posterior predicts the higher-utility option before simulated response noise. The utility gap measures the loss of the final proposed design relative to the simulated ideal.

The paired improvement in agreement was 4.02 percentage points. The approximate 95% normal interval across simulated tastes was 2.24 to 5.81 points. The 120 paired trials are the units for that calculation. The policies differ in candidate generation as well as selection. A follow-up should compare random selection from the same shortlist to isolate the effect of information gain.

**Limitations.** The simulator shares the model's utility assumptions. Someone with two favourite styles, context-dependent colour preferences or changing goals could behave very differently. The benchmark excludes manual interventions and skips. The blind choice in the app compares a suggested shape against one random shape, whereas the simulation compares two question policies. These are different tests. No human study has been run.

### Analyse one local session

Download **Session data** from the editor or model panel. Pass its path as the final argument.

```sh
node experiments/audit.js Clayform-session.json
```

The audit reconstructs the model from the final votes and reports model changes, isolated features, skipped questions, blind selection and the distance between the suggestion and manual edits. Earlier question pairs remain fixed after a correction. The stored per-pair information describes the original comparison when shown. The audit recomputes probabilities using any revised votes. A new blind check after a correction is no longer independent of prior exposure.

## Try a two-round pilot

Can you tell which method better captured your taste? Choose **Study** in the studio, or start with one of these questions.

| Question | What changes between rounds |
| --- | --- |
| [Does the next question matter?](https://www.nabil.se/research/clayform/index.html#study) | The same Bayesian model learns in both rounds. After a shared opening pair, one method selects informative pairs and the other samples pairs at random. |
| [Do manual controls help?](https://www.nabil.se/research/clayform/index.html#guided) | Both rounds use adaptive questions. In one round, focus the next pair on one feature or reverse an earlier choice while you are still training. |

1. Read the participation note and opt in. Each round starts from a fresh model. The order is random. Choose eight times per round. Skips add no evidence and do not count toward eight.
2. Compare the proposal with a random alternative. Both have the same finish so you can judge shape. Skip if you have no preference. Optionally rate control and trust from 1 to 7.
3. Compare the two proposals side by side with their positions randomised. Choose or skip before the reveal. Neither comparison teaches the model.
4. Save the JSON only if you want a record. **Clear and leave** restores the studio. The study keeps choices in memory and sends no responses to a server. The downloaded file remains on your device.

### Review pilot files

Use **Researcher tools** on the study start screen to open up to 100 completed files of a single study type, each at most 32 KB. To compute the same summary locally using Node.js, pass the paths to the files.

```sh
node experiments/analyse.js session1.json session2.json
```

Each `clayform-pilot-1` record stores the protocol, a random seed and an ordered list of actions. It contains no name or clock time. Treat preferences as private and review only records shared for that purpose. Keep the software version used to collect them. The analyser reconstructs each comparison, rejects invalid sequences and repeated seeds, and counts sessions. It cannot verify that sessions came from different people.

- **Final choice** compares the methods directly. The blind check in each round compares a proposal with a random alternative. Skips are excluded from answered comparisons.
- **Control and trust** report median ratings and response counts. Paired counts use only complete pairs, ordered as adaptive higher, tied, other method higher.
- **Interventions** count sessions containing at least one reversal or a focused vote. Feature counts follow proportion, shoulder, opening, fluting, twist and finish. One session can count under several features.

The results are descriptive. A person may remember a previous design or notice when controls appear. Random order helps vary that experience across sessions but does not guarantee balanced groups. A preference for one proposal is a different outcome from agreement on unseen pairs in the simulation. No human findings are reported here.

### Rebuild the offline copy

After changing files in `dist/`, run `node experiments/build.js` and open `Clayform.html` offline. The standalone file contains both the studio and pilot.

## Source map

- `dist/model.js` implements preference inference, information gain, controlled comparisons and deterministic replay.
- `dist/pottery.js` builds an outer surface, rolled rim, inner wall and base, then renders a depth-buffered mesh on Canvas. The OBJ is geometry only, Y-up, with nominal height 180 mm. Inspect scale, thickness and intersections before fabrication. No physical print has been tested.
- `dist/studio.js` implements the comparison flow, corrections, blind check, editor and local export.
- `dist/revisions.js` resolves relative edits, records the applied version tree and explains each decision.
- `dist/design.js` checks proposed edits, presents the two meshes and lets the user accept individual changes.
- `dist/study.js` defines the pilot and session replay. `dist/pilot.js` handles consent, comparisons and local review.
- `experiments/` contains the simulation, audit and recorded results. The tests also check the orientation of shared edges on an example OBJ.

## Scientific grounding

- Brochu, de Freitas and Ghosh (2007), [Active Preference Learning with Discrete Choice Data](https://papers.nips.cc/paper/2007/hash/b6a1085a27ab7bff7550f8a3bd017df8-Abstract.html). The paper motivates discovering visual preferences from pairwise decisions.
- Houlsby, Huszár, Ghahramani and Lengyel (2011), [Bayesian Active Learning for Classification and Preference Learning](https://arxiv.org/abs/1112.5745). The predictive entropy formulation motivates the query score. Clayform uses a discrete hypothesis set in place of the paper's Gaussian process formulation.
- Brochu, Brochu and de Freitas (2010), [A Bayesian Interactive Optimization Approach to Procedural Animation Design](https://diglib.eg.org/items/58cedf12-3f4c-4149-8df0-31e99b1c6f04). This work inspired the use of human feedback to adjust procedural parameters.

Clayform is an independent, AI-assisted prototype. Its ceramic geometry, interaction design and simulation are specific to this project.
