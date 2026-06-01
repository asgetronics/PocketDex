import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { SKIP_ERROR_TOAST } from '../interceptors/error-context';
import { ConfigService } from './config.service';

/**
 * Mensaje de chat OpenAI-compatible. `content` admite texto plano o el formato
 * multi-parte (array) que usan los mensajes con imagen para visión.
 */
export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | unknown[];
}

export interface ChatOptions {
  /** Si es true, pide `response_format: json_object`. */
  json?: boolean;
  /** Temperatura del modelo (por defecto 0.4). */
  temperature?: number;
}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
}

/**
 * Cliente genérico para el endpoint LLM OpenAI-compatible configurado en Ajustes
 * (mismo `recognition.baseUrl/model/apiKey`). Reutilizado por reconocimiento por imagen,
 * el chat del Profesor y el análisis de counters. La API key es opcional (Pollinations
 * funciona sin ella). El error se propaga sin toast global: cada feature lo muestra inline.
 */
@Injectable({ providedIn: 'root' })
export class LlmService {
  private http = inject(HttpClient);
  private config = inject(ConfigService);

  chat(messages: ChatMessage[], opts: ChatOptions = {}): Observable<string> {
    const cfg = this.config.get().recognition;
    const headers = new HttpHeaders({
      'Content-Type': 'application/json',
      ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {})
    });

    const body: Record<string, unknown> = {
      model: cfg.model,
      messages,
      temperature: opts.temperature ?? 0.4
    };
    if (opts.json) body['response_format'] = { type: 'json_object' };

    return this.http.post<ChatCompletionResponse>(cfg.baseUrl, body, {
      headers,
      context: new HttpContext().set(SKIP_ERROR_TOAST, true)
    }).pipe(
      map(res => {
        const content = res.choices?.[0]?.message?.content ?? '';
        return typeof content === 'string' ? content : JSON.stringify(content);
      })
    );
  }
}
