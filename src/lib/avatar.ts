const AVATAR_SIZE = 192

export async function prepareAvatar(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()

    const crop = Math.min(image.naturalWidth, image.naturalHeight)
    const size = Math.min(crop, AVATAR_SIZE)
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const context = canvas.getContext('2d', { alpha: false })
    if (!context || !size) throw new Error('Cannot draw avatar')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, size, size)
    context.imageSmoothingQuality = 'high'
    context.drawImage(
      image,
      (image.naturalWidth - crop) / 2,
      (image.naturalHeight - crop) / 2,
      crop,
      crop,
      0,
      0,
      size,
      size,
    )

    const webp = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.82))
    if (webp?.type === 'image/webp') return webp
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    if (jpeg?.type === 'image/jpeg') return jpeg
    throw new Error('Cannot encode avatar')
  } finally {
    URL.revokeObjectURL(url)
  }
}
