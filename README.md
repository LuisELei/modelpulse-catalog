# ModelPulse Catalog

Feed JSON publicly and automatically updated with AI model rankings in three categories: **intelligence**, **free** and **price/value ratio**.

Generated every **6 hours** via **GitHub Actions** and published to **GitHub Pages**, without own servers or mandatory API keys.

## Public Endpoint

```text
https://luiselei.github.io/modelpulse-catalog/catalog.json
```

## Content of `catalog.json`

Each run produces a JSON file with the 3 rankings (up to 25 models per group):

| Group | Criterion |
| --- | --- |
| `intelligence` | Sorted by intelligence index (`Artificial Analysis Intelligence Index`, with fallback to normalized `Design Arena ELO` from 0 to 100). |
| `free` | Text output models with $0 price for input and output, sorted by intelligence and context window. |
| `value` | Paid models with known quality, sorted by `quality ÷ (3 × input + 1 × output)` in USD per million tokens. |

Also includes update metadata (`generatedAt`, `source.modelCount`, `source.providers`, `methodologyText`).

## Data Sources

- **[OpenRouter Models API](https://openrouter.ai/api/v1/models)** *(active by default, no key required)*: public catalog, prices, context windows and embedded benchmarks.
- **Groq** *(optional)*: if the repository defines the secret `GROQ_API_KEY`, its free models are also included.

Excludes `:batch` and `:tee` variants, automatic routers (`~*`), models with per-request charges (`pricing.request > 0`) and models without text output.

## Structure

```text
.
├── .github/workflows/update-catalog.yml   # Automatic pipeline (every 6h) → GitHub Pages
├── scripts/build-catalog.mjs              # Node.js script with no external dependencies
└── README.md
```

## Local Usage

Requires Node.js 18+:

```bash
node scripts/build-catalog.mjs
```

Generates `public/catalog.json`.

## Fork / Self-Deploy

1. Fork this repository (or create a public repo with these files).
2. Go to **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. Go to **Actions → Update ModelPulse Catalog** and click **Run workflow** to publish your first `catalog.json`.
