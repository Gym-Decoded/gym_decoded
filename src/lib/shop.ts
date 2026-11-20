import { SHOP_PRODUCTS, type ShopColorId, type ShopProductId } from '../components/shop/shop'
import type { CatalogProduct, OrderPayload } from './api/shop'

export function isKnownProduct(slug: string): slug is ShopProductId {
  return slug in SHOP_PRODUCTS
}

export function asColor(code: string | null | undefined): ShopColorId | undefined {
  return (code ?? undefined) as ShopColorId | undefined
}

export function defaultColor(product: CatalogProduct) {
  return product.colors.find((c) => c.is_default) ?? product.colors[0] ?? null
}

export const ORDER_STATUS_LABELS: Record<OrderPayload['status'], string> = {
  received: 'Přijatá',
  shipped: 'Odeslaná',
  delivered: 'Doručená',
  cancelled: 'Zrušená',
}

export const WITHDRAWAL_DAYS = 14

export interface ContactFields {
  full_name: string
  email: string
  phone: string
  street: string
  city: string
  postal_code: string
}

/** Mirrors the shipping_addresses / place_order checks so the user sees the problem before sending. */
export function contactErrors(c: ContactFields) {
  return {
    full_name: c.full_name.trim().length < 2 ? 'Vyplň jméno a příjmení.' : null,
    email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c.email.trim()) ? null : 'Zadej platný e-mail.',
    phone: !c.phone.trim() || /^\+?[0-9 ]{9,20}$/.test(c.phone.trim()) ? null : 'Telefon zadej číslicemi, např. +420 777 123 456.',
    street: c.street.trim().length < 2 ? 'Vyplň ulici a číslo popisné.' : null,
    city: c.city.trim().length < 2 ? 'Vyplň obec.' : null,
    postal_code: /^\d{3} ?\d{2}$/.test(c.postal_code.trim()) ? null : 'PSČ má 5 číslic.',
  }
}

/** Withdrawal is open until delivery and 14 days after it; cancelled orders cannot be withdrawn. */
export function canWithdraw(order: Pick<OrderPayload, 'status' | 'delivered_at'>, now = Date.now()): boolean {
  if (order.status === 'cancelled') return false
  if (!order.delivered_at) return true
  return now - new Date(order.delivered_at).getTime() <= WITHDRAWAL_DAYS * 86_400_000
}
