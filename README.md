# Hosted News Canvas Generator

A hosted Next.js app that turns a pasted news story into a staged interactive
HTML explainer with optional reviewer diagnostics.

## Setup

```bash
npm install
cp .env.example .env.local
```

Set `OPENAI_API_KEY` in `.env.local`. `OPENAI_MODEL` defaults to `gpt-5.5`.

## Development

```bash
npm run dev
```

Open `http://localhost:3000`.

## Benchmark Review

The normal app uses the staged news canvas pipeline. To compare it against the
old one-shot agent, set:

```bash
ENABLE_NEWS_CANVAS_BENCHMARK=true
```

Start the app and open `/benchmark`. The page reads the flag at runtime. With
the flag enabled, the one-shot API checks its generated HTML with the same
validator used by the staged pipeline before returning a preview.

## Verification

```bash
npm run test
npm run build
npm run test:e2e
```

Live OpenAI calls are not used in CI-oriented tests. The API and browser flow are tested with mocked generation responses.
