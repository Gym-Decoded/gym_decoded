// Delivers the transactional e-mail outbox (order confirmation and status changes, withdrawal and complaint
// confirmations) through the Resend HTTP API. Called every minute by pg_cron while mail is waiting.
// Env: RESEND_API_KEY, EMAIL_FROM (e.g. "Gym Decoded <obchod@gymdecoded.com>"), EMAIL_REPLY_TO (optional).

import { adminClient, env, json, requireServiceRole, serve } from '../_shared/supabase.ts'

type Payload = Record<string, any>

const czk = new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: 'CZK', maximumFractionDigits: 0 })
const dateFormat = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'Europe/Prague' })
const dateTimeFormat = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Prague' })

const RESOLUTIONS: Record<string, string> = {
  repair: 'oprava', replacement: 'výměna', discount: 'sleva', withdrawal: 'odstoupení od smlouvy', other: 'jiný požadavek',
}

function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
}

function itemsTable(items: Payload[], withPrice: boolean): string {
  const rows = items.map((i) => `<tr><td>${esc(i.product_name)} · ${esc(i.color_label)} · ${esc(i.size)}</td>
    <td align="right">${esc(i.quantity)} ks</td>${withPrice ? `<td align="right">${czk.format(i.line_total_czk)}</td>` : ''}</tr>`)
  return `<table cellpadding="6" style="border-collapse:collapse;width:100%">${rows.join('')}</table>`
}

function render(kind: string, p: Payload): { subject: string; html: string } {
  const address = `${esc(p.street)}, ${esc(p.postal_code)} ${esc(p.city)}`
  const delivery = p.estimated_delivery_from
    ? `${dateFormat.format(new Date(p.estimated_delivery_from))}–${dateFormat.format(new Date(p.estimated_delivery_to))}`
    : ''

  switch (kind) {
    case 'order_confirmation':
      return {
        subject: `Objednávka ${p.order_number} přijata`,
        html: `<h1>Děkujeme za objednávku</h1>
          <p>Objednávku <strong>${esc(p.order_number)}</strong> jsme přijali a připravujeme ji k odeslání.</p>
          ${itemsTable(p.items ?? [], true)}
          <p>Zboží: ${czk.format(p.items_total_czk)}<br>Doprava: ${p.shipping_czk === 0 ? 'zdarma' : czk.format(p.shipping_czk)}<br>
          <strong>Celkem: ${czk.format(p.total_czk)}</strong> · platba při převzetí</p>
          <p>Doručení na adresu: ${address}<br>Předpokládané doručení: ${delivery}</p>`,
      }
    case 'order_shipped':
      return {
        subject: `Objednávka ${p.order_number} je na cestě`,
        html: `<h1>Zásilka je u dopravce</h1>
          <p>Objednávku <strong>${esc(p.order_number)}</strong> jsme odeslali${p.carrier ? ` přes ${esc(p.carrier)}` : ''}.</p>
          ${p.tracking_number ? `<p>Číslo zásilky: ${esc(p.tracking_number)}${p.tracking_url ? ` · <a href="${esc(p.tracking_url)}">sledovat zásilku</a>` : ''}</p>` : ''}
          <p>Připrav si prosím ${czk.format(p.total_czk)} k platbě při převzetí.</p>`,
      }
    case 'order_delivered':
      return {
        subject: `Objednávka ${p.order_number} byla doručena`,
        html: `<h1>Objednávka je doručená</h1>
          <p>Od smlouvy můžeš odstoupit do 14 dnů od převzetí přímo v aplikaci v sekci Moje objednávky.</p>`,
      }
    case 'order_cancelled':
      return {
        subject: `Objednávka ${p.order_number} byla zrušena`,
        html: `<h1>Objednávka byla zrušena</h1><p>Pokud máš dotaz, odpověz na tento e-mail.</p>`,
      }
    case 'withdrawal_received':
      return {
        subject: `Potvrzení odstoupení od smlouvy – ${p.order_number}`,
        html: `<h1>Odstoupení jsme přijali</h1>
          <p>Objednávka ${esc(p.order_number)}, přijato ${dateTimeFormat.format(new Date(p.created_at))}.</p>
          ${itemsTable(p.items ?? [], false)}
          <p>Zboží nám zašli nejpozději do 14 dnů. Platbu vrátíme do 14 dnů od odstoupení, včetně nákladů na původní dopravu.</p>`,
      }
    case 'complaint_received':
      return {
        subject: `Potvrzení reklamace ${p.complaint_number}`,
        html: `<h1>Reklamaci jsme přijali</h1>
          <p>Reklamace <strong>${esc(p.complaint_number)}</strong> k objednávce ${esc(p.order_number)}
          (${esc(p.product_name)} · ${esc(p.color_label)} · ${esc(p.size)}), přijato ${dateTimeFormat.format(new Date(p.created_at))}.</p>
          <p>Nahlášená vada: ${esc(p.description)}<br>Požadované vyřízení: ${esc(RESOLUTIONS[p.requested_resolution] ?? p.requested_resolution)}
          ${p.custom_request ? ` – ${esc(p.custom_request)}` : ''}</p>
          <p>Reklamaci vyřídíme nejpozději do 30 dnů.</p>`,
      }
    default:
      throw new Error(`Unknown e-mail kind ${kind}`)
  }
}

serve(async (req) => {
  requireServiceRole(req)
  const admin = adminClient()
  const { data: messages, error } = await admin.rpc('claim_email_outbox', { p_limit: 20 })
  if (error) throw error

  let sent = 0
  for (const message of messages ?? []) {
    let failure: string | null = null
    try {
      const { subject, html } = render(message.kind, message.payload as Payload)
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: env('EMAIL_FROM'),
          to: [message.to_email],
          reply_to: Deno.env.get('EMAIL_REPLY_TO') || undefined,
          subject,
          html: `<div style="font-family:Poppins,Arial,sans-serif;color:#252a32;max-width:560px">${html}</div>`,
        }),
      })
      if (!res.ok) failure = `Resend ${res.status}: ${(await res.text()).slice(0, 300)}`
      else sent++
    } catch (e) {
      failure = e instanceof Error ? e.message : String(e)
    }
    await admin.rpc('complete_email_outbox', { p_id: message.id, p_error: failure ?? undefined })
  }

  return json({ claimed: messages?.length ?? 0, sent })
})
