# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Founders and clients deciding whether to bring Bhawesh a project. They arrive from a link (LinkedIn, GitHub, a referral), skim on a phone or laptop, and want to know within a minute what he builds, whether it is real and shipped, and how to reach him.

## Product Purpose
Personal portfolio of Bhawesh Verma, senior software engineer at Sanas AI (Bangalore). It shows the products he has built end to end, tells his path as a story, hosts his writing, and ends in a direct way to contact him. Success: a founder finishes the visit believing he can take an idea to a working product, and sends an email.

## Positioning
He works in real-time speech AI by day (voice agents, call insights, noise cancellation products at Sanas) and ships his own products end to end at night: native Mac apps, AI products, a live e-commerce shop, home-lab tools. The proof is the shipped things themselves, not claims about scale.

## Operating Context
Visitors come from a shared link, usually on a phone first. They compare him with other freelancers or senior engineers. Some read a case study or a post; most look at the first screen, the project list and the contact.

## Capabilities and Constraints
- Existing app: Vite + React 18 + TypeScript, React Router, Vitest + Playwright tests, a build step that turns Markdown/dev.to posts into pages, a contact form, résumé PDF. Served from Cloud Run at bhawesh.dev.
- Pages: home, work, project case studies, writing, post pages, contact. Keep them as pages with transitions between routes.
- No sound on the site.

## Evidence on Hand
- Projects with their own published facts: Validatyr, SpaceLens, Perch, Git Switch, Sanas Playground, Universal RAG Agent, GenAI Slackbots, Any Speak, Crawler AI (src/data/projects.ts), screenshots in public/projects/.
- Newer projects cleared for the site (Dec 2026): Callwright (build, run and improve AI voice agents; live demo callwright-one.vercel.app), Fireglass (fast Apple TV style home screen for Fire TV plus a phone remote; public repo), the on-device call-insights SLM (a distilled 4B model that reaches 89% of a frontier reference on the quality judge, 7.6 s per call on an Apple M4 Pro; do not claim it ships in the Sanas app).
- Career: USEReady (Nov 2021 to Nov 2023), Terawe (Jan 2024 to Feb 2025), Sanas AI (Feb 2025 to now). B.Tech CS, SVIST.
- Must NOT appear: "millions of events" or similar scale claims, Kafka as a lead claim, internal Sanas codenames, MR numbers, colleague names, review counts or inbox-agent numbers, Speech Insights release details, "open to opportunities" wording.

## Product Principles
- Show the built thing, not adjectives about it.
- Every fact on the page is one he has published or confirmed.
- A founder should reach contact without hunting.
- Quiet, exact copy in his own voice; no hype.
