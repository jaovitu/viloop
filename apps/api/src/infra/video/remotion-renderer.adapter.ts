import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { VideoCompositionProps } from '@viloop/shared';
import { SHORT_VIDEO_COMPOSITION_ID } from '@viloop/video';
import type { IVideoRenderer } from '../../common/ports/video-renderer.port';

@Injectable()
export class RemotionRendererAdapter implements IVideoRenderer {
  private readonly logger = new Logger(RemotionRendererAdapter.name);
  private bundleLocation: string | null = null;

  constructor(private readonly configService: ConfigService) {}

  async render(params: {
    composition: VideoCompositionProps;
    outputPath: string;
    onProgress?: (progress: number) => Promise<void> | void;
  }): Promise<void> {
    const serveUrl = await this.getBundleLocation();
    const inputProps = params.composition as unknown as Record<string, unknown>;
    const browserExecutable = this.resolveBrowserExecutable();

    const composition = await selectComposition({
      serveUrl,
      id: SHORT_VIDEO_COMPOSITION_ID,
      inputProps,
      ...(browserExecutable ? { browserExecutable } : {}),
    });

    await renderMedia({
      composition: {
        ...composition,
        width: 1080,
        height: 1920,
      },
      serveUrl,
      codec: 'h264',
      outputLocation: params.outputPath,
      inputProps,
      ...(browserExecutable ? { browserExecutable } : {}),
      onProgress: ({ progress }) => {
        void params.onProgress?.(progress);
      },
    });
  }

  private async getBundleLocation(): Promise<string> {
    if (this.bundleLocation) {
      return this.bundleLocation;
    }

    const entryPoint = this.resolveEntryPoint();
    this.logger.log(`Empacotando composição Remotion a partir de ${entryPoint}`);
    this.bundleLocation = await bundle({
      entryPoint,
    });
    return this.bundleLocation;
  }

  private resolveEntryPoint(): string {
    const require = createRequire(__filename);
    const videoMain = require.resolve('@viloop/video');
    const packageRoot = join(dirname(videoMain), '..');
    const candidates = [
      join(packageRoot, 'src/entry.ts'),
      join(packageRoot, 'dist/entry.js'),
    ];

    const entryPoint = candidates.find((candidate) => existsSync(candidate));
    if (!entryPoint) {
      throw new Error('Não foi possível localizar o entry point de @viloop/video');
    }

    return entryPoint;
  }

  private resolveBrowserExecutable(): string | null {
    const configured = this.configService.get<string>(
      'REMOTION_BROWSER_EXECUTABLE',
    );
    if (configured && existsSync(configured)) {
      return configured;
    }

    const puppeteerRoot = join(homedir(), '.cache/puppeteer/chrome-headless-shell');
    if (existsSync(puppeteerRoot)) {
      const versions = readdirSync(puppeteerRoot).sort().reverse();
      for (const version of versions) {
        const candidate = join(
          puppeteerRoot,
          version,
          'chrome-headless-shell-mac-arm64',
          'chrome-headless-shell',
        );
        if (existsSync(candidate)) {
          return candidate;
        }
      }
    }

    const systemChrome =
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    return existsSync(systemChrome) ? systemChrome : null;
  }
}
