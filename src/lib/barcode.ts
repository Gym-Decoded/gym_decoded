const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e']

type ReadBarcode = (video: HTMLVideoElement) => string | undefined | Promise<string | undefined>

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

async function createSoftwareReader(): Promise<ReadBarcode> {
  const { BarcodeFormat, BinaryBitmap, DecodeHintType, HTMLCanvasElementLuminanceSource, HybridBinarizer, MultiFormatReader, NotFoundException } = await import('@zxing/library')
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('Canvas is unavailable')

  const reader = new MultiFormatReader()
  reader.setHints(new Map([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E]]]))

  return (video) => {
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight))
    const width = Math.max(1, Math.round(video.videoWidth * scale))
    const height = Math.max(1, Math.round(video.videoHeight * scale))
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    context.drawImage(video, 0, 0, width, height)

    try {
      const frame = new BinaryBitmap(new HybridBinarizer(new HTMLCanvasElementLuminanceSource(canvas)))
      return reader.decodeWithState(frame).getText()
    } catch (error) {
      if (!(error instanceof NotFoundException)) throw error
    }
  }
}

export async function createBarcodeReader(): Promise<ReadBarcode> {
  const Detector = window.BarcodeDetector
  if (Detector) {
    try {
      const supported = await Detector.getSupportedFormats()
      if (FORMATS.every((format) => supported.includes(format))) {
        const detector = new Detector({ formats: FORMATS })
        let fallback: ReadBarcode | undefined
        return async (video) => {
          if (fallback) return fallback(video)
          try {
            return (await detector.detect(video))[0]?.rawValue
          } catch {
            fallback = await createSoftwareReader()
            return fallback(video)
          }
        }
      }
    } catch {
      // Some implementations expose the API without a usable detector.
    }
  }
  return createSoftwareReader()
}
