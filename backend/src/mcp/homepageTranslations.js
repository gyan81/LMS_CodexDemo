import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

const entries = readFileSync(new URL('./homepageTranslations.tsv', import.meta.url), 'utf8')
  .trim().split(/\r?\n/).map((line) => line.split('\t'))

export const sourceTexts = entries.map(([text]) => text)
export const sourceVersion = createHash('sha256').update(JSON.stringify(sourceTexts)).digest('hex')
export const targetLanguages = ['hi', 'kn']
const translations = new Map(entries.map(([text, hi, kn]) => [text, { hi, kn }]))
if (translations.size !== entries.length || entries.some((entry) => entry.length !== 3 || entry.some((text) => !text.trim()))) {
  throw new Error('Invalid homepage translation catalog.')
}

export function translateHomepageTexts(targetLanguage, texts) {
  if (!targetLanguages.includes(targetLanguage) || !Array.isArray(texts) || texts.length > sourceTexts.length
    || texts.some((text) => !translations.has(text))) throw new Error('Unsupported homepage translation request.')
  return texts.map((text) => translations.get(text)[targetLanguage])
}
