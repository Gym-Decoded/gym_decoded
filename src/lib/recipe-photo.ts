const MAX_PHOTO_BYTES = 40 * 1024
const ENCODING_PASSES = [
  { edge: 512, quality: 0.68 },
  { edge: 384, quality: 0.60 },
  { edge: 256, quality: 0.50 },
] as const

export async function prepareRecipePhoto(file: File): Promise<string> {
  if (file.type === 'image/svg+xml') throw new Error('Recipe photos must be raster images')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()

    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', { alpha: false })
    const longestEdge = Math.max(image.naturalWidth, image.naturalHeight)
    if (!context || !longestEdge) throw new Error('Cannot draw recipe photo')

    let format = 'image/webp'
    for (const { edge, quality } of ENCODING_PASSES) {
      const scale = Math.min(1, edge / longestEdge)
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, canvas.width, canvas.height)

      let photo = canvas.toDataURL(format, quality)
      if (!photo.startsWith(`data:${format};base64,`)) {
        format = 'image/jpeg'
        photo = canvas.toDataURL(format, quality)
      }
      if (photo.startsWith(`data:${format};base64,`)) {
        const encoded = photo.slice(photo.indexOf(',') + 1)
        const padding = encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0
        if (encoded.length * 3 / 4 - padding <= MAX_PHOTO_BYTES) return photo
      }
    }
    throw new Error('Cannot encode recipe photo within the size limit')
  } finally {
    URL.revokeObjectURL(url)
  }
}
