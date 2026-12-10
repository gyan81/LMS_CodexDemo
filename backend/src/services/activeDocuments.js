import { randomUUID } from 'node:crypto'
import { DocumentChatError } from './documentChatError.js'

const documents = new Map()
const activeWork = new Set()
const lifetimeMs = 60 * 60 * 1000
const documentCapacity = 24

function removeExpired() {
  const now = Date.now()
  for (const [accountId, document] of documents) {
    if (document.expiresAt <= now) documents.delete(accountId)
  }
}

setInterval(removeExpired, 60 * 1000).unref()

export function saveActiveDocument(accountId, name, pages) {
  removeExpired()
  documents.delete(accountId)
  if (documents.size >= documentCapacity) documents.delete(documents.keys().next().value)
  const document = { id: randomUUID(), name, pages, expiresAt: Date.now() + lifetimeMs }
  documents.set(accountId, document)
  return document
}

export function getActiveDocument(accountId) {
  const document = documents.get(accountId)
  if (!document || document.expiresAt > Date.now()) return document
  documents.delete(accountId)
  return undefined
}

export function describeDocument(document) {
  if (!document) return null
  return {
    id: document.id,
    name: document.name,
    pageCount: document.pages.length,
    pagesWithoutText: document.pages.filter((page) => !/\p{L}|\p{N}/u.test(page)).length,
  }
}

export async function runDocumentWork(accountId, action) {
  if (activeWork.has(accountId) || activeWork.size >= 4) {
    throw new DocumentChatError(429, 'The chatbot is busy. Wait a moment and try again.')
  }
  activeWork.add(accountId)
  try {
    return await action()
  } finally {
    activeWork.delete(accountId)
  }
}
