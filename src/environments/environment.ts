export const environment = {
  production: false,

  pokeApiBaseUrl: 'https://pokeapi.co/api/v2',

  recognition: {
    baseUrl: 'https://text.pollinations.ai/openai/v1/chat/completions',
    model: 'openai-large',
    systemPrompt:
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
      'Return at most 3 alternatives. Always lowercase names. Do not invent Pokémon outside the canonical roster.'
  },

  /**
   * URL pattern for 3D GLB models. Use {id} placeholder for the National Pokédex number.
   * Source: https://github.com/Pokemon-3D-api/assets (regular + shiny variants).
   * Set to empty string to disable the 3D rotable tab.
   */
  model3dUrlPattern: 'https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/regular/{id}.glb',
  model3dShinyUrlPattern: 'https://raw.githubusercontent.com/Pokemon-3D-api/assets/main/models/opt/shiny/{id}.glb'
};
