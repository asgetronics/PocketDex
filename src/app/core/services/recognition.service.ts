import { HttpClient, HttpHeaders, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { SKIP_ERROR_TOAST } from '../interceptors/error-context';
import { Observable, from, of, forkJoin, switchMap, map, catchError, throwError } from 'rxjs';
import { RecognitionAlternative, RecognitionResponse } from '../models';
import { ConfigService } from './config.service';
import { PokemonService } from './pokemon.service';

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
}

interface ParsedRecognition {
  name: string;
  confidence: number;
  alternatives: { name: string; confidence: number }[];
}

/**
 * Reconocimiento de Pokémon vía endpoint OpenAI-compatible (Pollinations / OpenAI / Groq / etc.).
 *
 * Espejo del `OpenAiCompatibleRecognitionService` del backend C# original: mismo system prompt
 * (inglés, claves "name"/"confidence"/"alternatives"), mismo user prompt en inglés con
 * "Hint: ..." opcional, `response_format: json_object`, `temperature: 0`, resolución del id
 * vía `/pokemon/{name}` directo contra PokéAPI.
 *
 * Diferencia intencionada: la API key NO es obligatoria. Pollinations (el default) funciona sin
 * key con rate-limit reducido; el C# la exigía porque su escenario asumía OpenAI/Azure.
 */
@Injectable({ providedIn: 'root' })
export class RecognitionService {
  private http = inject(HttpClient);
  private config = inject(ConfigService);
  private pokemonService = inject(PokemonService);

  recognize(image: Blob, _filename = 'capture.png', hint?: string): Observable<RecognitionResponse> {
    return from(this.blobToDataUrl(image, _filename)).pipe(
      switchMap(dataUrl => this.callModel(dataUrl, hint)),
      switchMap(content => {
        const parsed = this.parseModelJson(content);
        if (!parsed) {
          return of<RecognitionResponse>({
            pokemonId: null,
            pokemonName: '',
            confidence: 0,
            alternatives: [],
            parsed: false
          });
        }
        if (!parsed.name) {
          return of<RecognitionResponse>({
            pokemonId: null,
            pokemonName: '',
            confidence: parsed.confidence,
            alternatives: [],
            parsed: true
          });
        }
        return this.resolveIds(parsed);
      })
    );
  }

  // ---- Llamada al modelo ----

  private callModel(dataUrl: string, hint?: string): Observable<string> {
    const cfg = this.config.get().recognition;
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {})
    });

    const userText = (hint && hint.trim().length > 0)
      ? `Which Pokémon is in this image? Hint: ${hint.trim()}`
      : 'Which Pokémon is in this image?';

    const body = {
      model: cfg.model,
      messages: [
        { role: 'system', content: cfg.systemPrompt },
        {
          role: 'user',
          content: [
            { type: 'text', text: userText },
            { type: 'image_url', image_url: { url: dataUrl } }
          ]
        }
      ],
      response_format: { type: 'json_object' },
      temperature: 0
    };

    // El componente scan ya muestra su propio error inline: omitimos el toast global.
    return this.http.post<ChatCompletionResponse>(cfg.baseUrl, body, {
      headers,
      context: new HttpContext().set(SKIP_ERROR_TOAST, true)
    }).pipe(
      map(res => {
        const content = res.choices?.[0]?.message?.content ?? '';
        return typeof content === 'string' ? content : JSON.stringify(content);
      }),
      catchError(err => throwError(() => err))
    );
  }

  // ---- Parsing del JSON del modelo ----

  private parseModelJson(raw: string): ParsedRecognition | null {
    if (!raw) return null;
    const candidate = this.extractJsonObject(raw);
    if (!candidate) return null;
    try {
      const obj = JSON.parse(candidate);
      const name = String(obj?.name ?? '').trim().toLowerCase();
      const confidence = this.clamp01(Number(obj?.confidence));
      const altsRaw: any[] = Array.isArray(obj?.alternatives) ? obj.alternatives : [];
      const alternatives = altsRaw
        .slice(0, 5)
        .map(a => ({
          name: String(a?.name ?? '').trim().toLowerCase(),
          confidence: this.clamp01(Number(a?.confidence))
        }))
        .filter(a => a.name.length > 0);
      return { name, confidence, alternatives };
    } catch {
      return null;
    }
  }

  private extractJsonObject(raw: string): string | null {
    const trimmed = raw.trim();
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) return trimmed;
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      const inner = fenced[1].trim();
      if (inner.startsWith('{')) return inner;
    }
    const block = trimmed.match(/\{[\s\S]*\}/);
    return block ? block[0] : null;
  }

  private clamp01(n: number): number {
    if (!Number.isFinite(n)) return 0;
    return Math.max(0, Math.min(1, n));
  }

  // ---- Resolución de ids por nombre ----

  private resolveIds(p: ParsedRecognition): Observable<RecognitionResponse> {
    const mainId$ = this.pokemonService.resolveIdByName(p.name);
    const altIds$ = p.alternatives.length === 0
      ? of([] as (number | null)[])
      : forkJoin(p.alternatives.map(a => this.pokemonService.resolveIdByName(a.name)));

    return forkJoin({ mainId: mainId$, altIds: altIds$ }).pipe(
      map(({ mainId, altIds }) => {
        const alternatives: RecognitionAlternative[] = p.alternatives.map((a, i) => ({
          name: a.name,
          confidence: a.confidence,
          pokemonId: altIds[i] ?? null
        }));
        return {
          pokemonId: mainId,
          pokemonName: p.name,
          confidence: p.confidence,
          alternatives,
          parsed: true
        };
      })
    );
  }

  // ---- Imagen → data URL ----

  private blobToDataUrl(blob: Blob, filename: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result);
        // Si por algún motivo el blob no tiene MIME, intentamos inferirlo del filename.
        if (result.startsWith('data:application/octet-stream') || result.startsWith('data:;')) {
          const mime = this.guessMime(filename) ?? 'image/png';
          const comma = result.indexOf(',');
          if (comma > 0) {
            resolve(`data:${mime};base64,${result.substring(comma + 1)}`);
            return;
          }
        }
        resolve(result);
      };
      reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer la imagen'));
      reader.readAsDataURL(blob);
    });
  }

  private guessMime(filename: string): string | null {
    const lower = filename.toLowerCase();
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
    if (lower.endsWith('.png')) return 'image/png';
    if (lower.endsWith('.webp')) return 'image/webp';
    return null;
  }
}
