import { Pipe, PipeTransform } from '@angular/core';

/**
 * Conversor de Markdown básico a HTML para las respuestas del LLM (Profesor, counters):
 * negrita, cursiva, código en línea, listas y párrafos. Escapa el HTML de entrada antes de
 * aplicar el formato; la salida se enlaza con `[innerHTML]`, que Angular además sanea.
 */
@Pipe({ name: 'markdown', standalone: true })
export class MarkdownPipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    if (!value) return '';

    const escaped = value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const lines = escaped.split(/\r?\n/);
    const out: string[] = [];
    let inList = false;

    for (const raw of lines) {
      const line = raw.trim();
      const bullet = line.match(/^(?:[-*•]|\d+\.)\s+(.*)$/);
      if (bullet) {
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push(`<li>${this.inline(bullet[1])}</li>`);
      } else {
        if (inList) { out.push('</ul>'); inList = false; }
        if (line) out.push(`<p>${this.inline(line)}</p>`);
      }
    }
    if (inList) out.push('</ul>');

    return out.join('');
  }

  /** Formato en línea: **negrita**, *cursiva*, `código`. La negrita va primero para no chocar con la cursiva. */
  private inline(text: string): string {
    return text
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/__([^_]+)__/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
  }
}
