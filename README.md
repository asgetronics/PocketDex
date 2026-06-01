# PocketDex

> A creature encyclopedia built with Angular: browse, search, compare in battle and even identify creatures from a photo using AI.

**PocketDex is a personal learning project, released for free use.** It was built to explore Angular 19, standalone components, signals, internationalization and integrating public APIs. Feel free to clone it, study it, modify it and reuse it — see the [License](#license) section.

> ⚠️ **Unofficial fan project — not affiliated with, endorsed or sponsored by Nintendo, Game Freak or The Pokémon Company.** "Pokémon" and all related names are trademarks of their respective owners. Those names appear here only descriptively, because the app consumes public data about them. See the [Legal & disclaimer](#legal--disclaimer) section.

---

## Features

- 📖 **Creature index** with infinite scroll and responsive grid.
- 🔎 **Search** with autocomplete (by name or number).
- 🧪 **Filters** by generation and elemental type.
- 🗂️ **Detail page**: base stats (radar chart), abilities, level-up moves, evolution chain, type effectiveness, sprite gallery and **rotatable 3D models**.
- ⚔️ **Battle simulator**: pick two creatures and get a stats + type-advantage analysis.
- 📷 **Image recognition (scan)**: upload an image or use the camera and let a vision LLM identify the creature.
- 🌐 **Internationalization (i18n)**: English and Spanish, auto-detected from the browser, switchable at runtime.
- ⚙️ **Settings page**: override API endpoints, recognition model/key and 3D model URLs at runtime (persisted in `localStorage`).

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

### Image recognition (optional)

The scan feature calls an OpenAI-compatible vision endpoint (Pollinations by default). To use a vision model you typically need a token:

1. Copy `src/environments/secrets.example.ts` to `src/environments/secrets.ts` (this file is git-ignored).
2. Set your token:

   ```ts
   export const secrets = {
     recognitionApiKey: 'YOUR_TOKEN'
   };
   ```

3. Alternatively, paste the key (and change the endpoint/model) from the **Settings → Recognition** page at runtime.

You can point the recognition endpoint to any OpenAI-compatible API (Pollinations, OpenAI, Groq, OpenRouter, …).

## Internationalization

Translations are static JSON files in `public/i18n/` (`en.json`, `es.json`). The initial language is detected from the browser (falling back to English) and can be changed from the language switcher in the toolbar; the choice is persisted in `localStorage`. To add a language, drop a new `<lang>.json` file and register the code in `src/app/core/services/language.service.ts`.

## Data sources & credits

PocketDex does **not** bundle game assets; it fetches them at runtime from public sources:

- **[PokéAPI](https://pokeapi.co/)** — creature data (stats, types, abilities, moves, evolutions).
- **[PokeAPI/sprites](https://github.com/PokeAPI/sprites)** — sprites and official artwork.
- **[Pokemon-3D-api/assets](https://github.com/Pokemon-3D-api/assets)** — 3D `.glb` models.
- **[Pollinations](https://pollinations.ai/)** — AI image recognition.

All creature data, names, sprites and artwork are the intellectual property of their respective owners.

## License

The **source code** of this project is released under the [MIT License](LICENSE) — you are free to use, copy, modify and distribute it.

The MIT license **covers only the original code** in this repository. It does **not** grant any rights over third-party content the app consumes at runtime (creature data, names, sprites, artwork, 3D models), which remain the property of their respective owners.

## Legal & disclaimer

This is an **unofficial, non-commercial fan project created for learning purposes**. It is **not affiliated with, endorsed, sponsored or approved by Nintendo, Game Freak or The Pokémon Company**.

"Pokémon", "Pokédex" and all related names, characters and imagery are trademarks and/or copyrights of Nintendo, Game Freak and The Pokémon Company. These terms are used here in a purely **descriptive (nominative)** way, since the application displays publicly available data about them; without them the app would lose its meaning.

If you are a rights holder and have any concern about this project, please open an issue and the relevant content will be addressed.
