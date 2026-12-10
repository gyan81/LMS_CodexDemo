export const pdfLimits = {
  bytes: 5 * 1024 * 1024,
  pages: 120,
  textBytes: 240000,
  question: 500,
  passage: 760,
  resultCount: 12,
}

const stopWords = new Set('a an the which what who where when why how many much is are was were be been of in on to and or for from at as this that these those it its my me you please tell say list show can does do did according about pdf document any all there'.split(' '))
const sentences = new Intl.Segmenter('en', { granularity: 'sentence' })

export function plainText(text) {
  return text.replace(/\s+/gu, ' ').trim()
}

export function searchTerms(text) {
  return [...new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word) => word.length > 1 && !stopWords.has(word))
    .map((word) => word.length > 4 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word))]
}

export function freeCourseQuery(question) {
  const terms = searchTerms(question)
  return terms.includes('free') && terms.includes('course')
    && terms.every((term) => ['free', 'course', 'catalog', 'catalogue', 'available', 'offered', 'proposed', 'launch'].includes(term))
}

export function freeCourseName(text) {
  const columns = text.trim().split(/[ \t]{2,}/u)
  return columns.length >= 3 && /^free$/iu.test(columns.at(-1)) ? columns[0] : ''
}

export function overviewLength(question, fileName = '') {
  const prompt = plainText(question).toLowerCase()
  const length = prompt.match(/\b(?:in|using|within) (?:just )?(one|two|1|2) sentences?\b/u)
  const request = plainText(length ? prompt.replace(length[0], ' ') : prompt)
    .replace(/\s*[.!?]+$/u, '')
    .replace(/^(?:(?:can|could|would) you |please )+/u, '')
    .replace(/^tell me (?=what (?:is|does) )/u, '')
  const command = request.match(/^(?:summari[sz]e|read|describe|tell(?: me)? about|(?:give me )?(?:(?:a|an) )?(?:(?:brief|short|quick) )?(?:summary|overview)(?: of)?)(?: (.+))?$/u)
  const topic = command?.[1]
    ?? request.match(/^what(?: is|'s) (?:the purpose of )?(.+?)(?: (?:about|(?:used )?for))?$/u)?.[1]
    ?? request.match(/^what does (.+) (?:contain|cover|describe)$/u)?.[1]
    ?? request.match(/^tell(?: me)? (?:what )?(.+) is (?:about|for)$/u)?.[1]
  if (!command && !topic) return 0
  const subject = (topic ?? '').replace(/^(?:the|this|my|your) /u, '')
    .replace(/^(?:uploaded|active|attached|current) /u, '').replace(/["“”`]/gu, '')
  const filename = fileName.toLowerCase()
  const namedFile = subject.replace(/ (?:pdf|document|file)$/u, '')
  if (subject && !/^(?:pdf(?: file| document)?|document|file|it|this)$/u.test(subject)
    && (!filename || (namedFile !== filename && namedFile !== filename.replace(/\.pdf$/u, '')))) return 0
  return /^(?:1|one)$/iu.test(length?.[1] ?? '') ? 1 : 2
}

export function overviewSentences(text) {
  return Array.from(sentences.segment(plainText(text)), ({ segment }) => segment.trim())
    .filter((sentence) => sentence.length <= 420 && searchTerms(sentence).length >= 3 && /[.!?]$/u.test(sentence))
}

function pagePassages(text) {
  return text.split(/\r?\n[ \t]*\r?\n/u).flatMap((block) => {
    const lines = block.trim().split(/\r?\n/u).filter(Boolean)
    const entries = lines.some((line) => line.trim().split(/[ \t]{2,}/u).length >= 3) ? lines : [block]
    return entries.flatMap((entry) => {
      const chunks = []
      let remaining = entry.trim()
      while (remaining.length > pdfLimits.passage) {
        const space = remaining.lastIndexOf(' ', pdfLimits.passage)
        const split = space > 0 ? space : pdfLimits.passage
        chunks.push(remaining.slice(0, split))
        remaining = remaining.slice(split).trimStart()
      }
      if (remaining) chunks.push(remaining)
      return chunks
    })
  })
}

export function retrievePassages(pages, question) {
  if (overviewLength(question)) {
    const candidates = pages.flatMap((text, index) => pagePassages(text)
      .filter((passage) => overviewSentences(passage).length)
      .map((passage) => ({ page: index + 1, text: passage })))
    const opening = candidates.slice(0, 6)
    const otherPages = new Map()
    for (const passage of candidates.slice(6)) {
      if (!otherPages.has(passage.page)) otherPages.set(passage.page, passage)
    }
    return [...opening, ...otherPages.values()].slice(0, pdfLimits.resultCount)
  }
  const terms = searchTerms(question)
  const freeCourses = freeCourseQuery(question)
  if (!terms.length) return []

  return pages.flatMap((text, index) => pagePassages(text).map((passage) => {
    const words = new Set(searchTerms(passage))
    const coverage = terms.filter((term) => words.has(term)).length
    return { page: index + 1, text: passage, score: coverage + (freeCourses && freeCourseName(passage) ? 8 : 0) }
  })).filter(({ score }) => score > 0)
    .sort((left, right) => right.score - left.score || left.text.length - right.text.length)
    .slice(0, pdfLimits.resultCount)
    .map(({ page, text }) => ({ page, text }))
}
