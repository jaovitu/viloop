export const IMAGE_GENERATOR = Symbol('IMAGE_GENERATOR');

export interface IImageGenerator {
  generate(params: {
    prompt: string;
    style: string;
    aspectRatio: '9:16';
  }): Promise<{ imageBuffer: Buffer; mimeType: string }>;
}
