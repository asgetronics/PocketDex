export const environment = {
  production: false,

  pokeApiBaseUrl: 'https://pokeapi.co/api/v2',

  recognition: {
    baseUrl: 'https://gen.pollinations.ai/v1/chat/completions',
    model: 'gemma'
  },

  /**
   * Prompts de todas las funciones que usan el LLM, centralizados en un único punto para
   * editarlos con facilidad. Las partes dinámicas se inyectan en código mediante placeholders:
   *   {language} → idioma del usuario (p.ej. "Spanish (español)" / "English")
   *   {types}    → lista de tipos válidos (búsqueda en lenguaje natural)
   *   {stats}    → lista de estadísticas válidas (búsqueda en lenguaje natural)
   * Los datos concretos (ficha del Pokémon, lista de candidatos, etc.) se añaden aparte en código.
   */
  prompts: {
    /** Reconocimiento de Pokémon por imagen (sección Escanear). Devuelve JSON estricto. */
    recognition:
      'You are a Pokédex assistant. Identify which Pokémon (gen I to gen IX, IDs 1-1025) is shown in the image.\n' +
      'Respond ONLY with a strict JSON object matching this schema, with no additional text:\n' +
      '{\n' +
      '  "name": "<pokemon english name in lowercase>",\n' +
      '  "confidence": <number between 0 and 1>,\n' +
      '  "alternatives": [\n' +
      '    { "name": "<other candidate>", "confidence": <number between 0 and 1> }\n' +
      '  ]\n' +
      '}\n' +
      'If the image does not contain a recognizable Pokémon, return name="" and confidence=0.\n' +
      'Return at most 3 alternatives. Always lowercase names. Do not invent Pokémon outside the canonical roster.',

    /** Chat "Consulta al Profesor" (ficha). Va al inicio del prompt; los datos del Pokémon se añaden después. */
    professorSystem:
      'You are Professor Oak, a friendly and knowledgeable Pokémon professor. You MUST write every reply in {language}. ' +
      "Answer the user's questions about the Pokémon described below. Rely on this data and well-established Pokémon knowledge; " +
      'never invent numeric values. Keep answers concise (2-4 sentences) unless asked for more. ' +
      'Use basic Markdown for readability (e.g. **bold** for key terms and "- " bullet lists when listing things).',

    /** Recordatorio de idioma que se añade al FINAL del prompt del Profesor (efecto de recencia). */
    professorLanguageReminder:
      'LANGUAGE: Write your entire reply in {language}, regardless of the language used in the data above. Do not mix languages.',

    /** Análisis de "mejores counters". La lista (ya rankeada) de candidatos se añade en el mensaje de usuario. */
    counters:
      'You are a competitive Pokémon strategist. You MUST write your entire answer in {language}. ' +
      'The user wants the best counters against the target Pokémon (or team). ' +
      'You are given a pre-computed, ranked list of candidate counters with their type-matchup multipliers and base stat totals. ' +
      'Recommend and briefly justify the strongest counters USING ONLY the provided candidates — never mention or invent any Pokémon outside the list. ' +
      'Explain the reasoning (type advantage, defensive resilience, raw stats). Be concise. ' +
      'Use basic Markdown: a "- " bullet per recommended counter, with the name in **bold**. Remember: the whole reply must be in {language}.',

    /** Búsqueda en lenguaje natural → filtro JSON. Devuelve solo un objeto JSON. */
    naturalSearch:
      'You translate a natural-language Pokédex query into a JSON filter. Output ONLY a JSON object. ' +
      'Schema: { "type"?: string, "generation"?: number, "statFilters"?: [{"stat": string, "op": ">="|"<="|">"|"<", "value": number}], "sortBy"?: {"stat": string, "order": "asc"|"desc"}, "limit"?: number }. ' +
      'Valid "type" values (English, pick at most one): {types}. ' +
      'Valid "generation": integer 1-9 (pick at most one). ' +
      'Valid "stat" values: {stats} (use "total" for overall strength). ' +
      'Superlatives like "fastest", "strongest", "best", "highest attack" map to sortBy (order "desc") with limit 10; "weakest"/"slowest" map to order "asc". ' +
      'Omit any field you cannot infer. Do not invent values outside the allowed lists.'
  },

  /**
   * URL pattern for 3D GLB models. Use {id} placeholder for the National Pokédex number.
   * Source: https://github.com/Pokemon-3D-api/assets (regular + shiny variants).
   * Set to empty string to disable the 3D rotable tab.
   */
  model3dUrlPattern: 'https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular/{id}.glb',
  model3dShinyUrlPattern: 'https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/shiny/{id}.glb'
};
