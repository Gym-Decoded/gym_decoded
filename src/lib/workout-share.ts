import type { SessionPayload } from './api/workouts'
import { clock, duration, num } from './format'

export interface WorkoutShareStats {
  duration_seconds: number
  sets: number
  volume_kg: number
  cardio_seconds: number
  distance_km: number | null
  distance_seconds: number
  avg_heart_rate: number | null
  cardio_energy_kcal: number | null
}

export function workoutShareStats(session: SessionPayload): WorkoutShareStats {
  const sets = session.exercises.flatMap((exercise) => exercise.sets)
  const cardio = session.exercises.flatMap((exercise) => exercise.cardio ? [exercise.cardio] : [])
  const withHeartRate = cardio.filter((entry) => entry.avg_heart_rate != null)
  const heartRateSeconds = withHeartRate.reduce((total, entry) => total + entry.duration_seconds, 0)
  return {
    duration_seconds: session.duration_seconds ?? 0,
    sets: sets.length,
    volume_kg: sets.reduce((total, set) => total + set.load_kg * set.reps, 0),
    cardio_seconds: cardio.reduce((total, entry) => total + entry.duration_seconds, 0),
    distance_km: cardio.some((entry) => entry.distance_km != null)
      ? cardio.reduce((total, entry) => total + (entry.distance_km ?? 0), 0)
      : null,
    distance_seconds: cardio.reduce((total, entry) => total + ((entry.distance_km ?? 0) > 0 ? entry.duration_seconds : 0), 0),
    avg_heart_rate: heartRateSeconds
      ? withHeartRate.reduce((total, entry) => total + (entry.avg_heart_rate ?? 0) * entry.duration_seconds, 0) / heartRateSeconds
      : null,
    cardio_energy_kcal: cardio.length ? cardio.reduce((total, entry) => total + entry.energy_kcal, 0) : null,
  }
}

function shareDuration(seconds: number) {
  return seconds < 60 ? `${seconds} s` : duration(seconds)
}

export function workoutShareMetrics(stats: WorkoutShareStats) {
  const metrics = stats.sets || !stats.cardio_seconds
    ? [{ label: 'Délka tréninku', value: shareDuration(stats.duration_seconds) }]
    : []
  if (stats.sets) {
    metrics.push({ label: 'Celkový objem', value: `${num(stats.volume_kg, 2)} kg` })
    metrics.push({ label: 'Série', value: num(stats.sets, 0) })
  }
  if (stats.cardio_seconds) {
    metrics.push({ label: 'Čas kardia', value: shareDuration(stats.cardio_seconds) })
    if (stats.distance_km) {
      metrics.push({ label: 'Vzdálenost', value: `${num(stats.distance_km, 2)} km` })
      if (stats.distance_seconds) {
        metrics.push({ label: 'Průměrné tempo', value: `${clock(Math.round(stats.distance_seconds / stats.distance_km))} /km` })
      }
    }
    if (metrics.length < 6 && stats.avg_heart_rate != null) {
      metrics.push({ label: 'Průměrný tep', value: `${num(stats.avg_heart_rate, 0)} tepů/min` })
    }
    if (metrics.length < 6 && stats.cardio_energy_kcal) {
      metrics.push({ label: 'Odhad energie', value: `${num(stats.cardio_energy_kcal, 0)} kcal` })
    }
  }
  return metrics
}

function encodeCanvas(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
}

function drawPhoto(canvas: HTMLCanvasElement, source: CanvasImageSource, width: number, height: number, edge: number) {
  const context = canvas.getContext('2d', { alpha: false })
  if (!context || !width || !height) throw new Error('Invalid photo')
  const scale = Math.min(1, edge / Math.max(width, height))
  canvas.width = Math.max(1, Math.round(width * scale))
  canvas.height = Math.max(1, Math.round(height * scale))
  context.imageSmoothingQuality = 'high'
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(source, 0, 0, canvas.width, canvas.height)
}

const PHOTO_ENCODINGS = [[1280, 0.78], [1080, 0.72], [840, 0.65], [600, 0.58]] as const

async function compressWorkoutPhoto(source: CanvasImageSource, width: number, height: number) {
  const canvas = document.createElement('canvas')
  for (const [edge, quality] of PHOTO_ENCODINGS) {
    drawPhoto(canvas, source, width, height, edge)
    const webp = await encodeCanvas(canvas, 'image/webp', quality)
    const photo = webp?.type === 'image/webp' ? webp : await encodeCanvas(canvas, 'image/jpeg', quality)
    if (photo && ['image/webp', 'image/jpeg'].includes(photo.type) && photo.size <= 220 * 1024) return photo
  }
  throw new Error('Photo exceeds byte limit')
}

export async function captureWorkoutPhoto(video: HTMLVideoElement): Promise<Blob> {
  const frame = document.createElement('canvas')
  drawPhoto(frame, video, video.videoWidth, video.videoHeight, PHOTO_ENCODINGS[0][0])
  return compressWorkoutPhoto(frame, frame.width, frame.height)
}

export async function prepareWorkoutPhoto(file: File): Promise<Blob> {
  if (file.type === 'image/svg+xml') throw new Error('Unsupported photo')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return await compressWorkoutPhoto(image, image.naturalWidth, image.naturalHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function createWorkoutShareCard(
  name: string,
  date: string,
  metrics: ReturnType<typeof workoutShareMetrics>,
  photoUrl: string | null,
): Promise<File> {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 1350
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) throw new Error('Canvas unavailable')

  const background = ctx.createLinearGradient(0, 1350, 1080, 0)
  background.addColorStop(0, '#10213b')
  background.addColorStop(0.55, '#1c3f6d')
  background.addColorStop(1, '#1454a9')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, 1080, 1350)

  if (photoUrl) {
    const image = new Image()
    image.src = photoUrl
    await image.decode()
    const scale = Math.max(1080 / image.naturalWidth, 1350 / image.naturalHeight)
    const width = image.naturalWidth * scale
    const height = image.naturalHeight * scale
    ctx.drawImage(image, (1080 - width) / 2, (1350 - height) / 2, width, height)
    const overlay = ctx.createLinearGradient(0, 0, 0, 1350)
    overlay.addColorStop(0, 'rgba(13,28,49,.75)')
    overlay.addColorStop(0.27, 'rgba(13,28,49,.12)')
    overlay.addColorStop(0.61, 'rgba(13,28,49,.78)')
    overlay.addColorStop(1, 'rgba(13,28,49,.98)')
    ctx.fillStyle = overlay
    ctx.fillRect(0, 0, 1080, 1350)
  } else {
    ctx.strokeStyle = '#ffffff22'
    ctx.lineWidth = 2
    for (const radius of [160, 240, 320, 400]) {
      ctx.beginPath()
      ctx.arc(905, 430, radius, 0, Math.PI * 2)
      ctx.stroke()
    }
  }

  ctx.fillStyle = '#fff'
  ctx.font = 'bold 42px system-ui, sans-serif'
  ctx.fillText('Gym Decoded', 76, 110)
  ctx.font = '34px system-ui, sans-serif'
  ctx.fillText(date, 76, 165)

  ctx.font = 'bold 76px system-ui, sans-serif'
  const title = Array.from(name.trim())
  const lines: string[] = []
  while (title.length && lines.length < 3) {
    let end = title.length
    while (end > 1 && ctx.measureText(title.slice(0, end).join('')).width > 925) end--
    const space = title.slice(0, end).lastIndexOf(' ')
    if (end < title.length && space > Math.floor(end / 2)) end = space
    let line = title.splice(0, end).join('').trim()
    if (lines.length === 2 && title.length) {
      while (ctx.measureText(`${line}…`).width > 925) line = Array.from(line).slice(0, -1).join('')
      line += '…'
    }
    lines.push(line)
  }
  const gridTop = 1238 - Math.ceil(metrics.length / 2) * 124
  const titleTop = gridTop - 63 - (lines.length - 1) * 88
  lines.forEach((line, index) => ctx.fillText(line, 76, titleTop + index * 88, 925))

  metrics.forEach(({ label, value }, index) => {
    const x = 76 + (index % 2) * 480
    const y = gridTop + Math.floor(index / 2) * 124
    ctx.fillStyle = '#e4efff'
    ctx.font = '30px system-ui, sans-serif'
    ctx.fillText(label, x, y, 440)
    ctx.fillStyle = '#fff'
    ctx.font = 'bold 50px system-ui, sans-serif'
    ctx.fillText(value, x, y + 57, 440)
  })

  const encoded = await encodeCanvas(canvas, 'image/jpeg', 0.9)
  if (!encoded) throw new Error('Share card unavailable')
  return new File([encoded], 'gym-decoded-trenink.jpg', { type: 'image/jpeg' })
}
