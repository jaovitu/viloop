export const SCRIPT_GENERATOR = Symbol('SCRIPT_GENERATOR');

export interface GeneratedSceneBlock {
  order: number;
  label: string;
  narrationText: string;
  visualPrompt: string;
}

export interface IScriptGenerator {
  generate(params: {
    topic: string;
    niche: string;
    language: string;
    targetDurationSec: number;
    visualStyle: string;
  }): Promise<{ title: string; scenes: GeneratedSceneBlock[] }>;

  rewriteBlock(params: {
    currentText: string;
    instruction: string;
    context: string;
    language: string;
  }): Promise<{ narrationText: string; visualPrompt: string }>;
}
