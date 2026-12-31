import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC_ROOT = join(__dirname, '..');
const INFRA_ROOT = join(SRC_ROOT, 'infra');

const FORBIDDEN_IMPORT =
  /(?:from\s+|require\()\s*['"](@aws-sdk\/[^'"]+|openai|elevenlabs|@elevenlabs\/[^'"]+|@google\/generative-ai|@google\/genai|replicate|@prisma\/client|bullmq|@nestjs\/bullmq|@remotion\/renderer|@remotion\/bundler)['"]/;

function collectSourceFiles(dir: string): string[] {
  const entries = readdirSync(dir);
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);

    if (stats.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
      continue;
    }

    if (entry.endsWith('.ts') && !entry.endsWith('.spec.ts')) {
      files.push(fullPath);
    }
  }

  return files;
}

describe('architecture boundaries', () => {
  it('keeps external SDKs inside src/infra', () => {
    const offenders = collectSourceFiles(SRC_ROOT)
      .filter((file) => !file.startsWith(INFRA_ROOT))
      .flatMap((file) => {
        const contents = readFileSync(file, 'utf8');
        return FORBIDDEN_IMPORT.test(contents)
          ? [relative(SRC_ROOT, file)]
          : [];
      });

    expect(offenders).toEqual([]);
  });

  it('keeps domain modules free of adapter SDK imports', () => {
    const modulesRoot = join(SRC_ROOT, 'modules');
    const offenders = collectSourceFiles(modulesRoot).flatMap((file) => {
      const contents = readFileSync(file, 'utf8');
      return FORBIDDEN_IMPORT.test(contents) ? [relative(SRC_ROOT, file)] : [];
    });

    expect(offenders).toEqual([]);
  });
});
