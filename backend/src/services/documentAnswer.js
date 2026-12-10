import { modelIsConfigured, selectModelQuotes } from '../data/pdfModel.js'
import { searchPdf } from '../data/pdfMcp.js'
import { freeCourseName, freeCourseQuery, overviewLength, overviewSentences, plainText, searchTerms } from './pdfPassages.js'

const notFound = 'I couldn’t find that in the PDF.'

function selectLocalQuotes(question, passages) {
  if (freeCourseQuery(question)) {
    const rows = passages.filter(({ text }) => freeCourseName(text))
    if (rows.length) return rows.map((source) => ({ ...source, excerpt: plainText(source.text) }))
  }

  const terms = searchTerms(question)
  if (terms.length < 2 || /^(?:who|when|why|how many|how much)\b/iu.test(question)) return []
  for (const passage of passages) {
    const sentences = plainText(passage.text).match(/[^.!?]+(?:[.!?]|$)/gu) ?? []
    const excerpt = sentences.map(plainText).find((sentence) => {
      const words = new Set(searchTerms(sentence))
      return sentence.length >= 20 && sentence.length <= 420 && terms.every((term) => words.has(term))
    })
    if (excerpt) return [{ ...passage, excerpt }]
  }
  return []
}

function overviewAnswer(name, evidence, limit) {
  const selected = new Map()
  for (const { text, excerpt, page } of evidence) {
    for (let sentence of overviewSentences(excerpt)) {
      if (plainText(text).startsWith(`Release scope. ${sentence}`)) {
        sentence = `The launch scope covers ${sentence[0].toLowerCase()}${sentence.slice(1)}`
      } else {
        sentence = sentence.replace(/^(product requirements document|report|guide|plan) for\b/iu, (_, kind) => `This PDF is a ${kind.toLowerCase()} for`)
      }
      if (!selected.has(sentence)) selected.set(sentence, page)
      if (selected.size === limit) break
    }
    if (selected.size === limit) break
  }

  return {
    answer: [...selected.keys()].join(' ') || notFound,
    citations: [...new Set(selected.values())].map((page) => ({ fileName: name, page })),
  }
}

export async function answerDocumentQuestion({ name, pages }, question) {
  const overviewLimit = overviewLength(question, name)
  const passages = await searchPdf(pages, overviewLimit ? 'Summarize this PDF.' : question)
  if (!passages.length) return { answer: notFound, citations: [] }
  if (overviewLimit) {
    let evidence = passages.map((passage) => ({ ...passage, excerpt: passage.text }))
    if (modelIsConfigured()) evidence = await selectModelQuotes(question, passages, overviewLimit)
    return overviewAnswer(name, evidence, overviewLimit)
  }
  const evidence = modelIsConfigured() ? await selectModelQuotes(question, passages) : selectLocalQuotes(question, passages)
  if (!evidence.length) return { answer: notFound, citations: [] }

  const freeCourses = freeCourseQuery(question)
    ? evidence.flatMap(({ text, excerpt }) => {
      const title = freeCourseName(text)
      return title && excerpt.includes(title) && /\bfree\b/iu.test(excerpt) ? [title] : []
    })
    : []
  const titles = [...new Set(freeCourses)]
  const excerpts = [...new Set(evidence.map(({ excerpt }) => excerpt))]
  const answer = titles.length
    ? `${new Intl.ListFormat('en', { type: 'conjunction' }).format(titles)} ${titles.length === 1 ? 'is' : 'are'} listed as free.`
    : excerpts.join(' ')
  const citations = [...new Set(evidence.map(({ page }) => page))].map((page) => ({ fileName: name, page }))
  return { answer, citations }
}
