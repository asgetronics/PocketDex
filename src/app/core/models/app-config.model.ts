export interface RecognitionConfig {
  baseUrl: string;
  model: string;
  systemPrompt: string;
  apiKey: string;
}

export interface AppConfig {
  pokeApiBaseUrl: string;
  recognition: RecognitionConfig;
  model3dUrlPattern: string;
  model3dShinyUrlPattern: string;
}

export type AppConfigOverrides = {
  pokeApiBaseUrl?: string;
  recognition?: Partial<RecognitionConfig>;
  model3dUrlPattern?: string;
  model3dShinyUrlPattern?: string;
};
