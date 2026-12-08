/**
 * Shapes of the shop data. The shop itself is the separate store site (store_gym_decoded); the app keeps these types
 * for the typed RPC payloads (types/app-database.ts) and the shipping address it shares with the store.
 */

export interface CatalogVariant {
  id: number
  sku: string
  size: string
  available: boolean
  price_czk: number
}

export interface CatalogColor {
  code: string
  label: string
  swatch: string
  image_path: string | null
  is_default: boolean
  variants: CatalogVariant[]
}

export interface CartItem {
  id: number
  variant_id: number
  quantity: number
  slug: string
  name: string
  color_label: string
  color_code: string
  image_path: string | null
  size: string
  unit_price_czk: number
  available: boolean
}

export interface Cart {
  items: CartItem[]
  items_total_czk: number
  shipping_czk: number
  payment_fee_czk: number
  total_czk: number
  estimated_delivery_from: string | null
  estimated_delivery_to: string | null
}

export interface OrderPayload {
  id: number
  order_number: string
  status: 'received' | 'shipped' | 'delivered' | 'cancelled'
  placed_at: string
  total_czk: number
  items_total_czk: number
  shipping_czk: number
  contact_name: string
  contact_email: string
  street: string
  city: string
  postal_code: string
  country_code: string
  estimated_delivery_from: string | null
  estimated_delivery_to: string | null
  tracking_number: string | null
  tracking_url: string | null
  carrier: string | null
  payment_fee_czk: number
  delivered_at: string | null
  items: { id: number; product_name: string; color_label: string; size: string; unit_price_czk: number; quantity: number }[]
  history: { status: OrderPayload['status']; note: string | null; created_at: string }[]
}

export interface Contact {
  full_name: string
  email: string
  phone: string
  street: string
  city: string
  postal_code: string
  country_code: string
}