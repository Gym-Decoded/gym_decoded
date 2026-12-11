const FORMATS = {
  food: ['ean_13', 'ean_8', 'upc_a', 'upc_e'],
  invite: ['qr_code'],
}

export type CodeKind = keyof typeof FORMATS
type CodeSource = HTMLVideoElement | HTMLImageElement
type ReadCode = (source: CodeSource) => string | undefined | Promise<string | undefined>

interface NativeBarcodeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>
}

declare global {
  interface Window {
    BarcodeDetector?: {
      new (options: { formats: string[] }): NativeBarcodeDetector
      getSupportedFormats(): Promise<string[]>
    }
  }
}

async function createSoftwareReader(kind: CodeKind): Promise<ReadCode> {
  const {
    BarcodeFormat,
    BinaryBitmap,
    ChecksumException,
    DecodeHintType,
    FormatException,
    HTMLCanvasElementLuminanceSource,
    HybridBinarizer,
    MultiFormatOneDReader,
    NotFoundException,
    QRCodeReader,
  } = await import('@zxing/library')
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas is unavailable')

  const hints = new Map([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]],
  ])
  // MultiFormatReader logs expected misses before returning control to the scanner.
  const reader = kind === 'invite' ? new QRCodeReader() : new MultiFormatOneDReader(hints)

  return (source) => {
    const video = source instanceof HTMLVideoElement
    const sourceWidth = video ? source.videoWidth : source.naturalWidth
    const sourceHeight = video ? source.videoHeight : source.naturalHeight
    const scale = Math.min(1, 960 / Math.max(sourceWidth, sourceHeight))
    const width = Math.max(1, Math.round(sourceWidth * scale))
    const height = Math.max(1, Math.round(sourceHeight * scale))
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    context.drawImage(source, 0, 0, width, height)

    try {
      const frame = new BinaryBitmap(new HybridBinarizer(new HTMLCanvasElementLuminanceSource(canvas)))
      return reader.decode(frame, kind === 'food' ? hints : undefined).getText()
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof FormatException || error instanceof ChecksumException) {
        return undefined
      }
      throw error
    }
  }
}

export async function createCodeReader(kind: CodeKind): Promise<ReadCode> {
  const formats = FORMATS[kind]
  const Detector = window.BarcodeDetector
  if (Detector) {
    try {
      const supported = await Detector.getSupportedFormats()
      if (formats.every((format) => supported.includes(format))) {
        const detector = new Detector({ formats })
        let fallback: ReadCode | undefined
        return async (source) => {
          if (fallback) return fallback(source)
          try {
            return (await detector.detect(source))[0]?.rawValue
          } catch {
            fallback = await createSoftwareReader(kind)
            return fallback(source)
          }
        }
      }
    } catch {
      // Some implementations expose the API without a usable detector.
    }
  }
  return createSoftwareReader(kind)
}
