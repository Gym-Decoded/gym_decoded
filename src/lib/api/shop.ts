import { supabase } from '../../utils/supabase'
import { unwrap } from '../errors'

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

export interface CatalogProduct {
  id: number
  slug: string
  name: string
  description: string | null
  price_czk: number
  collections: string[]
  colors: CatalogColor[]
  material_composition: string | null
  care_instructions: string | null
  manufacturer: string | null
  fit: string | null
}

export interface Collection {
  slug: string
  name: string
  description: string | null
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

export async function getCatalog(): Promise<CatalogProduct[]> {
  const rows = unwrap(await supabase.from('shop_catalog').select('*').order('sort'))
  return rows.map((r) => ({ ...r, collections: r.collections ?? [], colors: r.colors ?? [] }))
}

export async function getCollections(): Promise<Collection[]> {
  return unwrap(await supabase.from('shop_collections').select('slug, name, description').order('sort'))
}

export async function getShopStatus(): Promise<{ sales_enabled: boolean }> {
  return unwrap(await supabase.rpc('get_shop_status'))
}

export async function getCart(): Promise<Cart> {
  return unwrap(await supabase.rpc('get_cart', {}))
}

export async function addToCart(variantId: number): Promise<void> {
  unwrap(await supabase.rpc('add_to_cart', { p_variant_id: variantId }))
}

export async function setCartQuantity(itemId: number, quantity: number): Promise<void> {
  if (quantity <= 0) unwrap(await supabase.from('shop_cart_items').delete().eq('id', itemId))
  else unwrap(await supabase.from('shop_cart_items').update({ quantity }).eq('id', itemId))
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

export async function placeOrder(requestId: string, contact: Contact, expectedTotal: number, saveAddress: boolean): Promise<OrderPayload> {
  return unwrap(
    await supabase.rpc('place_order', {
      p_contact: { ...contact },
      p_shipping_method: 'address',
      p_payment_method: 'cod',
      p_save_address: saveAddress,
      p_client_request_id: requestId,
      p_expected_total_czk: expectedTotal,
    }),
  )
}

export async function listOrders() {
  return unwrap(
    await supabase.from('shop_orders').select('id, order_number, status, placed_at, total_czk').order('placed_at', { ascending: false }),
  )
}

export async function getOrder(id: number): Promise<OrderPayload | null> {
  return unwrap(await supabase.rpc('get_order', { p_order_id: id }))
}

export interface SellerInfo {
  seller_name: string | null
  company_id: string | null
  vat_id: string | null
  support_email: string | null
  support_phone: string | null
  returns_address: string | null
}

export async function getSellerInfo(): Promise<SellerInfo | null> {
  return unwrap(
    await supabase.from('shop_settings').select('seller_name, company_id, vat_id, support_email, support_phone, returns_address').maybeSingle(),
  )
}

export async function listWithdrawals(orderId: number) {
  return unwrap(await supabase.from('shop_withdrawals').select('id, status, created_at, refund_czk').eq('order_id', orderId).order('created_at'))
}

export async function listComplaints(orderId: number) {
  return unwrap(
    await supabase.from('shop_complaints').select('id, complaint_number, order_item_id, status, created_at').eq('order_id', orderId).order('created_at'),
  )
}

export async function submitWithdrawal(
  requestId: string,
  orderId: number,
  items: { order_item_id: number; quantity: number }[],
  bankAccount: string,
  reason: string,
) {
  return unwrap(
    await supabase.rpc('submit_withdrawal', {
      p_order_id: orderId,
      p_items: items,
      p_bank_account: bankAccount || undefined,
      p_reason: reason || undefined,
      p_client_request_id: requestId,
    }),
  )
}

export type ComplaintResolution = 'repair' | 'replacement' | 'discount' | 'withdrawal' | 'other'

export async function submitComplaint(
  requestId: string,
  orderItemId: number,
  description: string,
  resolution: ComplaintResolution,
  customRequest: string,
  email: string,
) {
  return unwrap(
    await supabase.rpc('submit_complaint', {
      p_order_item_id: orderItemId,
      p_description: description,
      p_requested_resolution: resolution,
      p_custom_request: customRequest || undefined,
      p_contact_email: email || undefined,
      p_client_request_id: requestId,
    }),
  )
}
