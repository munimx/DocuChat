import * as esbuild from 'esbuild';

await esbuild.build({
  entryPoints: ['src/main/main.ts', 'src/main/preload.ts'],
  bundle: true,
  platform: 'node',
  target: 'node20',
  outdir: 'dist/main',
  format: 'cjs',
  outExtension: { '.js': '.cjs' },
  sourcemap: true,
  external: [
    'electron',
    'better-sqlite3',
    'ollama',
    'chromadb',
    '@xenova/transformers',
    'onnxruntime-node',
    'sharp',
    'pdf-parse', // Has test file loading issues when bundled
  ],
  loader: {
    '.ts': 'ts',
  },
});

console.log('Main process build complete');
