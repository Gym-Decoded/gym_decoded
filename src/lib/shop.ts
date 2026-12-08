import { isEmail } from './validation'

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
    email: isEmail(c.email.trim()) ? null : 'Zadej platný e-mail.',
    phone: !c.phone.trim() || /^\+?[0-9 ]{9,20}$/.test(c.phone.trim()) ? null : 'Telefon zadej číslicemi, např. +420 777 123 456.',
    street: c.street.trim().length < 2 ? 'Vyplň ulici a číslo popisné.' : null,
    city: c.city.trim().length < 2 ? 'Vyplň obec.' : null,
    postal_code: /^\d{3} ?\d{2}$/.test(c.postal_code.trim()) ? null : 'PSČ má 5 číslic.',
  }
}