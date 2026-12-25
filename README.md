# NUTRIX AI: Train Smart. Eat Better.

A local fitness and nutrition app: calorie and macro calculator, meal planner, food database, progress tracker, themes and an optional AI assistant that uses your own API key.

## Run on Windows

1. Install **Node.js LTS** (20.19+ or 22.12+) from https://nodejs.org.
2. Extract the zip (right-click, **Extract All**).
3. Double-click **start.bat**. The first run downloads dependencies and needs internet.
4. The app opens at http://localhost:3001. Keep the window open while using it.

Manual alternative, in PowerShell or Command Prompt inside the folder:

```
npm ci
npm run build
npm start
```

If PowerShell blocks `npm`, use Command Prompt. If port 3001 is busy: `set PORT=3005` then `npm start`, and open that port.

## Development

| Command | What it does |
| --- | --- |
| `npm run dev` | Live reload at http://localhost:5173 (API on 3001) |
| `npm test` | Unit and API tests |
| `npm run typecheck` | TypeScript checks |

## Calculations and diet styles

Choose the diet style in Nutrition Calculator:

- **Original video formula:** preserves the reference video's weight-based protein/fat/carbohydrate calculation.
- **Balanced:** 25% protein / 30% fat / 45% carbohydrate.
- **High Protein:** 35% / 25% / 40%.
- **Lower Carb:** 30% / 40% / 30%.
- **Ketogenic-style:** 20% / 70% / 10%.
- **Mediterranean-style:** 20% / 35% / 45% macro illustration.
- **Plant-forward:** 20% / 30% / 50% macro illustration.
- **Custom:** user-defined macro percentages.

These preset percentages are editable educational starting points, not clinically prescribed diet plans. Mediterranean-style and plant-forward eating patterns are defined more by food choices and quality than by fixed macro percentages. The original video method remains available as a separate option.

Original video formulas: calories = kg × 28; protein = kg × 2.2 g; fat = calories ÷ 36 g; carbs = (calories − protein×4 − fat×9) ÷ 4; weekly loss estimate = kg × 0.007 (shown only for the Lose Weight goal).

- All multipliers are editable. Goal adjustment defaults to 0 kcal, so **choosing a goal does not change calories** until you set one.
- This method ignores height, age, sex and activity. The optional **Mifflin-St Jeor** method uses them, with -500 kcal for losing and +300 for gaining by default.
- Under age 18, no calorie reduction or weight-loss estimate is applied.

These are estimates, not medical or nutritional advice.

## AI assistant

Open **AI API Settings**, pick a provider, paste your key, press **Load models**, choose one and press **Connect**. Testing and chatting may be billed by your provider.

- Keys stay in the tab's memory, so a refresh erases them. They are sent to your local server, which forwards each request and stores nothing.
- Custom endpoints must be public `https` addresses. Local models (for example Ollama on localhost) are blocked by design.
- The provider may process or retain your prompts under its own privacy policy.

## Screens and phones

The layout is tested from 320 to 1920 px wide, portrait and landscape, with larger controls on touch screens. The server only accepts connections from the computer it runs on, so **a phone cannot open it over your Wi-Fi**. Phone access needs a secured (HTTPS, authenticated) setup that is not included.

## Deploy to GitHub + Vercel

This repository is configured for a same-origin Vercel deployment: Vite serves the frontend from `client/dist`, while `api/[...path].ts` exposes the existing Express API as a Vercel Node function. No separate Render service is required for this deployment.

1. Create a GitHub repository and push this folder. Keep `.env` files and API keys out of Git.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Keep the Root Directory at `./` (repository root). Vercel reads `vercel.json`.
4. Use the default build settings from `vercel.json`: `npm run build:vercel`, output `client/dist`.
5. Deploy. The API is same-origin at `/api/*`; do not set `VITE_API_BASE_URL`.
6. In Vercel Project Settings → Environment Variables, optionally set `ALLOWED_HOSTS` to your Vercel hostname (without `https://`) and `ALLOWED_ORIGINS` to your exact site origin (for example `https://your-project.vercel.app`). Set `TRUST_PROXY=1`. Vercel also supplies `VERCEL_URL` automatically.
7. Redeploy after changing environment variables. Check `https://your-project.vercel.app/api/health` for `{\"ok\":true}`.

The API proxy only uses the visitor's AI key for the current request; it is not written to a database or browser storage. The selected AI provider may process or retain prompts under its own policy. Before public launch, verify rate limits, provider terms, function execution limits and streaming behavior on your Vercel plan. Do not add a shared provider API key to Vercel environment variables.

For local development, the server listens on `127.0.0.1`. Production Vercel requests use HTTPS and the Vercel-provided host; the app checks configured host/origin allowlists. Never log the `x-ai-api-key` header.

## Data

Nothing is saved unless you enable it under **Privacy & Storage** (or Theme Settings). Export, import and clear are on the same page. Food values are an unverified sample set; to plug in a verified database, implement `FoodSource` in `client/src/services/foods.ts`.

## Structure

```
client/src  calculations, themes, context, components, pages, services, utils
server/src  app.ts (routes), providers (one adapter per API), services, utils (URL safety, redaction)
```
