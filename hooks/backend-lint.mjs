import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const fromFrontend = createRequire(new URL('../frontend/package.json', import.meta.url))
const { ESLint } = fromFrontend('eslint')
const js = fromFrontend('@eslint/js')
const globals = fromFrontend('globals')
const eslint = new ESLint({
  cwd: fileURLToPath(new URL('../', import.meta.url)),
  overrideConfigFile: true,
  overrideConfig: [js.configs.recommended, { languageOptions: { globals: globals.node } }],
})
const results = await eslint.lintFiles([
  'backend/{src,scripts,test}/**/*.{js,cjs,mjs}', 'hooks/**/*.{js,cjs,mjs}',
])
console.log((await eslint.loadFormatter('stylish')).format(results).trimEnd())
process.exitCode = results.some(({ errorCount }) => errorCount > 0) ? 1 : 0
