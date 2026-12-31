import { Injectable } from '@nestjs/common';
import type {
  GeneratedSceneBlock,
  IScriptGenerator,
} from '../../modules/script/script-generator.port';

const SCENE_LABELS = ['Gancho', 'Contexto', 'Tensão', 'Fecho'] as const;

@Injectable()
export class MockScriptAdapter implements IScriptGenerator {
  async generate(params: {
    topic: string;
    niche: string;
    language: string;
    targetDurationSec: number;
    visualStyle: string;
  }): Promise<{ title: string; scenes: GeneratedSceneBlock[] }> {
    const copy = this.copyFor(params.language);
    const title = copy.title(params.topic);

    const scenes = SCENE_LABELS.map((label, index) => ({
      order: index + 1,
      label,
      narrationText: copy.narration(label, params),
      visualPrompt: copy.visualPrompt(label, params),
    }));

    return { title, scenes };
  }

  async rewriteBlock(params: {
    currentText: string;
    instruction: string;
    context: string;
    language: string;
  }): Promise<{ narrationText: string; visualPrompt: string }> {
    const copy = this.copyFor(params.language);
    const narrationText = copy.rewrite(params.currentText, params.instruction);
    const visualPrompt = copy.rewriteVisual(narrationText, params.context);

    return { narrationText, visualPrompt };
  }

  private copyFor(language: string) {
    const normalized = language.toLowerCase();

    if (normalized.startsWith('pt')) {
      return {
        title: (topic: string) => topic.trim() || 'Roteiro sem título',
        narration: (
          label: (typeof SCENE_LABELS)[number],
          params: {
            topic: string;
            niche: string;
            targetDurationSec: number;
          },
        ) => {
          const lines: Record<(typeof SCENE_LABELS)[number], string> = {
            Gancho: `Você já parou para pensar em ${params.topic}? O que vem a seguir muda a forma como você vê isso.`,
            Contexto: `No universo de ${params.niche.toLowerCase()}, ${params.topic} parece simples à primeira vista, mas os detalhes contam outra história.`,
            Tensão: `O ponto crítico aparece quando as peças se encaixam: ${params.topic} deixa de ser curiosidade e vira revelação.`,
            Fecho: `Em ${params.targetDurationSec} segundos, fica o essencial: ${params.topic} ainda guarda uma última pergunta.`,
          };
          return lines[label];
        },
        visualPrompt: (
          label: (typeof SCENE_LABELS)[number],
          params: { topic: string; visualStyle: string },
        ) =>
          `Cena vertical 9:16, estilo ${params.visualStyle}, bloco ${label.toLowerCase()} sobre ${params.topic}, iluminação cinematográfica, alto contraste, sem texto na imagem.`,
        rewrite: (currentText: string, instruction: string) =>
          `${currentText.trim()} ${instruction.trim()}`.trim(),
        rewriteVisual: (narrationText: string, context: string) =>
          `Cena vertical 9:16 ilustrando: ${narrationText}. Contexto: ${context}. Sem texto na imagem.`,
      };
    }

    if (normalized.startsWith('es')) {
      return {
        title: (topic: string) => topic.trim() || 'Guion sin título',
        narration: (
          label: (typeof SCENE_LABELS)[number],
          params: {
            topic: string;
            niche: string;
            targetDurationSec: number;
          },
        ) => {
          const lines: Record<(typeof SCENE_LABELS)[number], string> = {
            Gancho: `¿Alguna vez pensaste en ${params.topic}? Lo que sigue cambia la forma de verlo.`,
            Contexto: `En el universo de ${params.niche.toLowerCase()}, ${params.topic} parece simple, pero los detalles cuentan otra historia.`,
            Tensão: `El punto crítico aparece cuando las piezas encajan: ${params.topic} deja de ser curiosidad y se vuelve revelación.`,
            Fecho: `En ${params.targetDurationSec} segundos queda lo esencial: ${params.topic} todavía guarda una última pregunta.`,
          };
          return lines[label];
        },
        visualPrompt: (
          label: (typeof SCENE_LABELS)[number],
          params: { topic: string; visualStyle: string },
        ) =>
          `Escena vertical 9:16, estilo ${params.visualStyle}, bloque ${label.toLowerCase()} sobre ${params.topic}, iluminación cinematográfica, alto contraste, sin texto en la imagen.`,
        rewrite: (currentText: string, instruction: string) =>
          `${currentText.trim()} ${instruction.trim()}`.trim(),
        rewriteVisual: (narrationText: string, context: string) =>
          `Escena vertical 9:16 ilustrando: ${narrationText}. Contexto: ${context}. Sin texto en la imagen.`,
      };
    }

    return {
      title: (topic: string) => topic.trim() || 'Untitled script',
      narration: (
        label: (typeof SCENE_LABELS)[number],
        params: {
          topic: string;
          niche: string;
          targetDurationSec: number;
        },
      ) => {
        const lines: Record<(typeof SCENE_LABELS)[number], string> = {
          Gancho: `Have you ever stopped to think about ${params.topic}? What comes next changes how you see it.`,
          Contexto: `In the world of ${params.niche.toLowerCase()}, ${params.topic} looks simple at first, but the details tell another story.`,
          Tensão: `The turning point hits when the pieces lock in: ${params.topic} stops being trivia and becomes a reveal.`,
          Fecho: `In ${params.targetDurationSec} seconds, the core remains: ${params.topic} still holds one last question.`,
        };
        return lines[label];
      },
      visualPrompt: (
        label: (typeof SCENE_LABELS)[number],
        params: { topic: string; visualStyle: string },
      ) =>
        `Vertical 9:16 scene, ${params.visualStyle} style, ${label.toLowerCase()} beat about ${params.topic}, cinematic lighting, high contrast, no text in the image.`,
      rewrite: (currentText: string, instruction: string) =>
        `${currentText.trim()} ${instruction.trim()}`.trim(),
      rewriteVisual: (narrationText: string, context: string) =>
        `Vertical 9:16 scene illustrating: ${narrationText}. Context: ${context}. No text in the image.`,
    };
  }
}
