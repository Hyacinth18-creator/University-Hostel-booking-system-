const KENYAN_MOBILE_PHONE = /^254[17]\d{8}$/;

export function isValidPhone(phone: string): boolean {
  return KENYAN_MOBILE_PHONE.test(phone);
}
