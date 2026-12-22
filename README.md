# Clayform

An interactive design experiment in which a person teaches a Bayesian preference model what they like about ceramic vessels. Each choice changes what the system asks next. The person can challenge the estimate, isolate a feature and reshape the result.

## Try it in two minutes

Open the standalone `Clayform.html` for a quick demo. To work on the source, open `dist/index.html` in a recent browser or serve the contents of `dist/` on a static host. There is no build step, external API, account or model download. Drag the vessel to rotate it. The left and right keys also rotate a focused canvas.

1. Choose between the terracotta and cobalt forms with A or B. Open **Model** and look at the estimates. There is very little evidence after a single choice.
2. Select **Opening**. Both alternatives now share every other parameter. Pick a mouth width. Explore a few more pairs.
3. Reopen **Model** and switch an earlier vote. The system replays the choices and revises its estimates. Skipping adds no evidence. Undo restores the previous pair.
4. After eight votes, the suggested shape appears next to a random shape in the same colour, with placement randomised. Choose or skip before the reveal. This comparison never updates training.
5. Adjust five sliders and six finishes. Save a piece, export an OBJ mesh or download your session as JSON.

The local collection and current session are kept in browser storage when available. They stay on the device until cleared. Visiting another origin will create a separate collection. The study record can reveal preferences. Export and share it deliberately.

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
node --test tests/check.js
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

## A human study to run next

Recruit consenting volunteers. Randomise the order of two conditions. In one session people use the adaptive policy alone. In the other, invite them to request individual features and revise votes. Keep the eight-vote budget, record skipped comparisons, and ask about perceived control on the same seven-point scale after each session. Use a fresh session for each condition. Keep saved designs and the model panel out of sight during the blind comparison. Do not collect names.

Report how often each suggested shape was selected over its random alternative, the distribution of manual changes by feature, and perceived control. Treat a skipped check as missing. State how many people used each override and discuss order effects. A pilot can reveal confusing controls before any larger experiment.

## Source map

- `dist/model.js` implements preference inference, information gain, controlled comparisons and deterministic replay.
- `dist/pottery.js` builds an outer surface, rolled rim, inner wall and base, then renders a depth-buffered mesh on Canvas. The OBJ is geometry only, Y-up, with nominal height 180 mm. Inspect scale, thickness and intersections before fabrication. No physical print has been tested.
- `dist/studio.js` implements the comparison flow, corrections, blind check, editor and local export.
- `experiments/` contains the simulation, audit and recorded results. The tests also check the orientation of shared edges on an example OBJ.

## Scientific grounding

- Brochu, de Freitas and Ghosh (2007), [Active Preference Learning with Discrete Choice Data](https://papers.nips.cc/paper/2007/hash/b6a1085a27ab7bff7550f8a3bd017df8-Abstract.html). The paper motivates discovering visual preferences from pairwise decisions.
- Houlsby, Huszár, Ghahramani and Lengyel (2011), [Bayesian Active Learning for Classification and Preference Learning](https://arxiv.org/abs/1112.5745). The predictive entropy formulation motivates the query score. Clayform uses a discrete hypothesis set in place of the paper's Gaussian process formulation.
- Brochu, Brochu and de Freitas (2010), [A Bayesian Interactive Optimization Approach to Procedural Animation Design](https://diglib.eg.org/items/58cedf12-3f4c-4149-8df0-31e99b1c6f04). This work inspired the use of human feedback to adjust procedural parameters.

Clayform is an independent, AI-assisted prototype. Its ceramic geometry, interaction design and simulation are specific to this project.
