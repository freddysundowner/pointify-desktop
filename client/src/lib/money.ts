import { store } from "@/store";

/** Currency code of the shop the user is working in (set at sign-in). */
export function currencyCode(): string {
  const code = (store.getState() as { currency?: string }).currency;
  return code && code.trim() ? code.trim() : "KES";
}
