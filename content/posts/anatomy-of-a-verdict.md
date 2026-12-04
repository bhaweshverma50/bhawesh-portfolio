---
title: "Anatomy of a verdict: scoring app ideas 0 to 100 from scraped reviews and threads"
date: 2026-06-04
tag: AI Systems
summary: How Validatyr turns "is this app idea any good?" into a number you can argue with, grounded in scraped reviews and community posts, with the final score computed in plain code.
cover: /media/validatyr-app/report-score.webp
links:
  - { label: GitHub, url: https://github.com/bhaweshverma50/validatyr }
---

Ask an LLM "is my app idea good?" and it will tell you yes. Enthusiastically. Every
time. That's not validation, that's a mirror.

[Validatyr](https://github.com/bhaweshverma50/validatyr) is my attempt at the opposite:
an app that answers with a **0 to 100 Opportunity Score** it can defend. I typed *"An app
that dials in your home espresso: snap a photo of the shot, get grind size and dose
corrections"* into the iOS app, with the market set to India. About two minutes later:
**71/100, "Moderate signal"**. Here's the machinery behind that number.

![The Validatyr home screen with the espresso idea typed in, market set to India, and a Validate idea button that says it takes about 2 minutes](/media/validatyr-app/idea-input.webp "The idea goes in as one sentence, with a market attached")

## The planner decides the run

The first call doesn't analyse anything. A cheap planner call reads the idea and
decides what this run should look like: a category (free-form, so an idea that fits
no box gets a new one), where competitors live (Play Store, App Store, web products,
marketplaces, crowdfunding, local players), which community sources and subreddits to
read, the competitor search queries, and which analysis agents the idea actually needs.

The model suggests; the code decides. The plan is clamped before anything uses it:
unknown channels are dropped, at most two extra agents, at most five subreddits. The
step count the app shows comes from the plan, so a dev tool and a crochet shop run
pipelines of different lengths.

For the espresso idea the plan came to eight steps: planning, the competitor search,
the community scan, reading reviews and threads, an MVP roadmap, two extra agents the
planner chose for this idea (computer vision feasibility, and the specialty coffee
market in India), and scoring.

![The live progress screen: a radar with Global and India rings and the step title Planning the research](/media/validatyr-app/live-competitors.webp "Step one: the planner works out what the idea actually is")

## Grounding before generating

The design rule hasn't changed: **no agent opines until something real has been
read.** Discovery searches the stores for the founder's market and the US one, tags
every competitor local or global, and scrapes reviews from Google Play and the App
Store. A separate grounded call covers the channels that aren't app stores. Then a
community scraper pulls from the sources the planner picked: Reddit, Hacker News
(Algolia), Product Hunt, Dev.to, Lemmy, Google News, Lobsters, G2.

This run found **6 competitors, 4 in India and 2 global** (Espresso Shot, Espresso
Shot Reader, Coffee Rings, Scooter's Coffee, Fellow among them) and read **178 Google
Play reviews, 20 Google News posts and 18 Hacker News posts.** Those counts aren't
something the model reports about itself. The report's "Sources read" section is built
in code from what the scraper actually returned, including a line for any source that
wasn't reached.

![The progress screen at the reading step: competitor names placed on the radar and the line Reading 178 reviews and the community threads](/media/validatyr-app/live-research.webp "Competitors land on the radar as they're found; then the reviews and threads get read")

The researcher agent turns that corpus into what users love, what they hate, and
community signals with their source attached. Pain points get one more check in code:
each is counted against the scraped text, and when two or more reviews or posts back
it, the report says how many ("in N of M reviews and posts"). This run's top complaint:
*uncertainty and guesswork when dosing or packing a shot.*

## Seven dimensions, one number

The market intelligence agent does the sizing, funded competitors, pricing,
go-to-market and biggest risks, using Google Search for every figure. It also scores
seven dimensions against a fixed rubric of bands (0 to 20 means the evidence is
clearly against, 81 to 100 means loud demand and no credible alternative). Without the
bands the model invented a new scale every run and the same idea drifted by several
points.

Then the scores are taken again, in a separate call with no search: the same rubric,
a fixed seed, and only the written findings as input. The search call's numbers carry
the noise of whichever pages came back; scoring the findings makes the score a function
of the evidence. If that call fails, the search call's score stands.

The final number is deliberately boring math, not another LLM call:

```python
WEIGHTS = {
    "pain_severity": 0.25,
    "market_gap": 0.20,
    "mvp_feasibility": 0.15,
    "competition_density": 0.15,
    "monetization_potential": 0.10,
    "community_demand": 0.10,
    "startup_saturation": 0.05,
}

def weighted_score(breakdown) -> int:
    return max(0, min(100, round(sum(getattr(breakdown, k) * w for k, w in WEIGHTS.items()))))
```

Two of the dimensions are inverted: competition and startup saturation score high when
the field is open and low when it's crowded or funded. The app shows the weights next
to the scores, so you can do the sum yourself. For the espresso idea:

| Dimension | Weight | Score |
| --- | --- | --- |
| Pain severity | 25% | 72 |
| Market gap | 20% | 85 |
| MVP feasibility | 15% | 55 |
| Competition | 15% | 65 |
| Monetization | 10% | 68 |
| Community demand | 10% | 78 |
| Startup saturation | 5% | 70 |

That's 18 + 17 + 8.25 + 9.75 + 6.8 + 7.8 + 3.5 = 71.1, which rounds to 71. Keeping the
aggregation in plain Python means the weighting is **inspectable and arguable**. You can
disagree with `pain_severity: 0.25` in a code review, which is the kind of argument a
scoring product should invite. Letting the model self-aggregate would bury that
decision inside a temperature.

![The Scores tab: a 71 out of 100 dial marked Moderate signal, and a Seven dimensions list with each weight, a bar and a score](/media/validatyr-app/report-dimensions.webp "Every dimension with its weight, so the 71 can be checked by hand")

The label is code too: 75 and up is a strong signal, 50 to 74 moderate, 25 to 49 weak,
anything lower very weak.

## The pipeline outlives the phone

Two minutes is long enough that someone will lock their phone mid-run. A validation
is a **server-side job**: the start call returns a job id at once, and the pipeline
writes each step's progress onto that job's database row. The app follows the row over
Supabase Realtime, with a slow poll running alongside in case Realtime drops. Leave the
app and the job keeps going; the progress screen says so, and you get a notification
when the report is ready. A cancel, a failure or a timeout gives the run back to your
allowance.

## What the number is for

![The report Summary tab: the 71 dial with Pain 72, Market gap 85 and Feasibility 55, above Three things to know](/media/validatyr-app/report-score.webp "The headline: three sub-scores under the dial, then the summary")

A 71 doesn't mean "build it." It means the market gap is the strongest signal (85),
the pain is real (72), and feasibility is the weak spot (55), *according to evidence
you can click through*. The report says where to start: Android first, India first.
And its biggest risks are specific, not generic: hardware makers like Acaia and Decent
Espresso shipping a similar AI dial-in, computer vision accuracy that depends on
lighting and camera angle, a learning curve that can churn the very beginners who need
the app most, and Android fragmentation in India.

![The Summary tab scrolled: three things to know, covering the strongest and weakest dimensions, the top complaint, and why India first](/media/validatyr-app/report-summary.webp "Three things to know, written from the scores and the evidence")

The score's job is to force a ranking between your ideas and to surface the receipts.
The deciding stays human. The code is open source:
[github.com/bhaweshverma50/validatyr](https://github.com/bhaweshverma50/validatyr).
