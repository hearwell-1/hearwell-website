# HearWell — interactive concept website

A responsive, static website and interactive concept app for a proposed AI-powered hearing-assistance system, designed around familiar voice profiles and temporary focus on unfamiliar speakers.

## Run it locally

Open `index.html` in any modern browser. No npm, server, build process, or account is required.

Alternatively, serve it from the folder:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000/`.

## Publish it

**GitHub Pages:** Create a repository, upload everything in this folder (including `index.html`, `styles.css`, `app.js`, `favicon.svg`), and enable Pages in **Settings → Pages** with the `main` branch and `/ (root)` folder.

**Netlify / Vercel:** Import the repository or drag this folder to a static-site deployment workflow. The site has no build step and no environment variables.

## Interactive capabilities

- Switch among Overview, Your People, Calibration, and Device tabs.
- Select adaptive/focus/awareness listening modes and adjust illustrative sliders.
- Toggle unfamiliar-speaker adaptation and simulate a temporary visitor.
- Add, edit, search, and remove demo profiles. Browser localStorage retains names and preferences locally.
- Explore a three-step example enrollment walkthrough and edit preferences per person.
- Toggle an illustrative device safety fallback state.
- Responsive layout and accessible controls with reduced-motion handling.

## What this does **not** do

This is **only a concept interface**. It does not record or identify voices, access the microphone, perform speech enhancement, train a voice model, pair with hearing devices, control clinical settings, or constitute a medical device. Percentages are arbitrary interface settings, not measured noise suppression or safe audio gains. Demo voice profiles are simple names/categories/preferences stored in browser localStorage, not biometric voiceprints. For production use, work with licensed hearing professionals, hearing-device hardware manufacturers, regulatory experts, and privacy counsel.

## Suggested next steps for a real product

1. Benchmark speaker-conditioned speech extraction with overlapping speech and variable noises.
2. Evaluate speaker embeddings, unknown-speaker tracking, and opt-in enrollment, with privacy/consent safeguards.
3. Define low-latency DSP hardware requirements and acoustic output safety limits.
4. Build a real application against the chosen manufacturer's device/BLE protocol.
5. Conduct formal audiological usability, safety, regulatory, and efficacy validation.

## Project files

- `index.html` — page layout and interactive app UI
- `styles.css` — visual design and responsive layouts
- `app.js` — demo interactions, view switching, and profile persistence
- `favicon.svg` — website icon
