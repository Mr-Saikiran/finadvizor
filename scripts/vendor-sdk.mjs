// Bundles @anthropic-ai/sdk into js/vendor/anthropic-sdk.mjs so the app needs no build step.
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
  outfile: 'js/vendor/anthropic-sdk.mjs',
});
await copyFile('node_modules/@anthropic-ai/sdk/LICENSE', 'js/vendor/anthropic-sdk.LICENSE');
console.log('js/vendor/anthropic-sdk.mjs updated');
