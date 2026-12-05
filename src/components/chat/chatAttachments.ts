import { chatService } from '../../services/chat.service'

// Tipurile pe care browserul le poate afișa ca <img>. HEIC nu — apare ca fișier de descărcat.
export const PREVIEWABLE_IMAGES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/**
 * Pozele deja descărcate în sesiune, pe mesaj: la schimbarea conversației sau la un mesaj nou nu
 * se mai cer o dată de la server.
 */
const imageCache = new Map<string, Promise<string>>()

export function loadChatImage(messageId: string): Promise<string> {
  let cached = imageCache.get(messageId)
  if (!cached) {
    cached = chatService.downloadAttachment(messageId).then((blob) => URL.createObjectURL(blob))
    cached.catch(() => imageCache.delete(messageId))
    imageCache.set(messageId, cached)
  }
  return cached
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
