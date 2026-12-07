// Bundles @anthropic-ai/sdk into js/vendor/anthropic-sdk.js and copies pdf.js, so the app needs no build step.
//   npm install && npm run vendor
import { build } from 'esbuild';
import { copyFile } from 'node:fs/promises';

await build({
  stdin: {
    contents: "export { default, Anthropic, APIError, AuthenticationError, RateLimitError, PermissionDeniedError, NotFoundError, BadRequestError, APIConnectionError, APIUserAbortError } from '@anthropic-ai/sdk';",
    resolveDir: process.cwd(),
    loader: 'js',
  },
  bundle: true,
  format: 'esm',
  platform: 'browser',
  minify: true,
  legalComments: 'eof',
  outfile: 'js/vendor/anthropic-sdk.js',
});
await copyFile('node_modules/@anthropic-ai/sdk/LICENSE', 'js/vendor/anthropic-sdk.LICENSE');
console.log('js/vendor/anthropic-sdk.js updated');

// pdf.js (Apache-2.0) reads uploaded or linked statements in the browser. Copied as .js so phone
// web views serve it with a JavaScript MIME type; loaded only when someone imports a PDF.
const { readFile, writeFile } = await import('node:fs/promises');
for (const [from, to] of [['pdf.min.mjs', 'pdf.js'], ['pdf.worker.min.mjs', 'pdf.worker.js']]) {
  const code = (await readFile(`node_modules/pdfjs-dist/build/${from}`, 'utf8')).replace(/\n?\/\/# sourceMappingURL=.*$/m, '');
  await writeFile(`js/vendor/${to}`, code);
  console.log(`js/vendor/${to} updated`);
}
await copyFile('node_modules/pdfjs-dist/LICENSE', 'js/vendor/pdf.LICENSE');
