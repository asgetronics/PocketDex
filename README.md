# PocketDex

> A creature encyclopedia built with Angular: browse, search, compare in battle, and tap into AI to identify creatures from a photo, chat with the Professor, find the best counters and search in natural language.

**PocketDex is a personal learning project, released for free use.** It was built to explore Angular 19, standalone components, signals, internationalization and integrating public APIs. Feel free to clone it, study it, modify it and reuse it — see the [License](#license) section.

> ⚠️ **Unofficial fan project — not affiliated with, endorsed or sponsored by Nintendo, Game Freak or The Pokémon Company.** "Pokémon" and all related names are trademarks of their respective owners. Those names appear here only descriptively, because the app consumes public data about them. See the [Legal & disclaimer](#legal--disclaimer) section.

---

## Features

- 📖 **Creature index** with infinite scroll and responsive grid.
- 🔎 **Search** with autocomplete (by name or number).
- 🧪 **Filters** by generation and elemental type.
- 🗂️ **Detail page**: base stats (radar chart), abilities, level-up moves, evolution chain, type effectiveness, sprite gallery and **rotatable 3D models**.
- ⚔️ **Battle simulator**: pick two creatures and get a stats + type-advantage analysis.
- 🌐 **Internationalization (i18n)**: English and Spanish, auto-detected from the browser, switchable at runtime.
- ⚙️ **Settings page**: override API endpoints, AI model/key and 3D model URLs at runtime (persisted in `localStorage`).

### AI-powered features

All of these share a single OpenAI-compatible LLM endpoint (configured once in **Settings → AI configuration**):

- 📷 **Image recognition (scan)**: upload an image or use the camera and let a vision model identify the creature.
- 🧑‍🔬 **Ask the Professor**: a multi-turn chat on each detail page, grounded in that creature's data (stats, abilities, type matchups, evolution).
- 🛡️ **Best counters**: pick a creature or a team and get the best counters — ranked deterministically from the type chart + stats, with an LLM-written analysis.
- ✨ **Natural-language search**: type a free query on the home page (e.g. *"the fastest electric ones"*) and a model turns it into filters.

## Tech stack

- [Angular 19](https://angular.dev/) (standalone components, signals, new control flow)
- [Angular Material](https://material.angular.io/) + [Bootstrap 5](https://getbootstrap.com/) + [PrimeNG](https://primeng.org/) for UI
- [@ngx-translate](https://ngx-translate.org/) for i18n (static JSON files)
- [@google/model-viewer](https://modelviewer.dev/) for 3D models
- [Chart.js](https://www.chartjs.org/) for stat charts

## Getting started

### Prerequisites

- **Node.js** 18.19+ or 20+
- **npm** 9+

### Installation

```bash
git clone <your-repo-url>
cd pocketdex
npm install
```

### Run (development)

```bash
npm start
```

Then open `http://localhost:4200/`. The app reloads automatically on source changes.

### Production build

```bash
npm run build
```

Artifacts are emitted to `dist/pokedex-app/`.

### Unit tests

```bash
npm test
```

## Configuration

Most settings have sensible defaults in `src/environments/environment.ts` and can be **overridden at runtime** from the in-app **Settings** page (saved to `localStorage`).

### AI configuration (optional)

A **single OpenAI-compatible LLM endpoint** powers every AI feature (image recognition, Ask the Professor, best counters and natural-language search). It defaults to [Pollinations](https://pollinations.ai/), which works **without a token** (with a stricter rate limit). To use another provider or lift the rate limit you typically need an API key, configurable two ways:

1. **Local file (default value):** copy `src/environments/secrets.example.ts` to `src/environments/secrets.ts` (git-ignored) and set your token:

   ```ts
   export const secrets = {
     recognitionApiKey: 'YOUR_TOKEN'
   };
   ```

2. **At runtime:** paste the key (and change the endpoint/model) from the **Settings → AI configuration** page. Runtime overrides take precedence over the local file.

You can point the endpoint to any OpenAI-compatible API (Pollinations, OpenAI, Groq, OpenRouter, …). The endpoint, model and key are shared by all AI features.

> ⚠️ **Security note:** runtime overrides (including the API key) are stored **unencrypted in the browser's `localStorage`**. Use a scoped/disposable key on shared machines.

#### Editing the prompts

All the system prompts (recognition, Professor chat, counters analysis, natural-language search) live together in the `prompts` block of `src/environments/environment.ts`, so you can tweak them in one place. Dynamic parts are injected via placeholders (`{language}`, `{types}`, `{stats}`).

## Internationalization

Translations are static JSON files in `public/i18n/` (`en.json`, `es.json`). The initial language is detected from the browser (falling back to English) and can be changed from the language switcher in the toolbar; the choice is persisted in `localStorage`. To add a language, drop a new `<lang>.json` file and register the code in `src/app/core/services/language.service.ts`.

## Data sources & credits

PocketDex does **not** bundle game assets; it fetches them at runtime from public sources:

- **[PokéAPI](https://pokeapi.co/)** — creature data (stats, types, abilities, moves, evolutions).
- **[PokeAPI/sprites](https://github.com/PokeAPI/sprites)** — sprites and official artwork.
- **[Pokemon-3D-api/assets](https://github.com/Pokemon-3D-api/assets)** — 3D `.glb` models.
- **[Pollinations](https://pollinations.ai/)** — default OpenAI-compatible LLM endpoint powering the AI features (recognition, Professor chat, counters analysis, natural-language search).

All creature data, names, sprites and artwork are the intellectual property of their respective owners.

## License

The **source code** of this project is released under the [MIT License](LICENSE) — you are free to use, copy, modify and distribute it.

The MIT license **covers only the original code** in this repository. It does **not** grant any rights over third-party content the app consumes at runtime (creature data, names, sprites, artwork, 3D models), which remain the property of their respective owners.

## Legal & disclaimer

This is an **unofficial, non-commercial fan project created for learning purposes**. It is **not affiliated with, endorsed, sponsored or approved by Nintendo, Game Freak or The Pokémon Company**.

"Pokémon", "Pokédex" and all related names, characters and imagery are trademarks and/or copyrights of Nintendo, Game Freak and The Pokémon Company. These terms are used here in a purely **descriptive (nominative)** way, since the application displays publicly available data about them; without them the app would lose its meaning.

If you are a rights holder and have any concern about this project, please open an issue and the relevant content will be addressed.
