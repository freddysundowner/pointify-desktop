import { toast } from "./hooks/use-toast";
import { useAppSelector } from "./store/hooks";
import { currencyCode } from "./lib/money";

export { APP_TIME_ZONE } from "./lib/timezone";
import { APP_TIME_ZONE } from "./lib/timezone";

export const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { 
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: APP_TIME_ZONE,
    });
};

  // Formats with the current shop's currency (falls back to the plain code if
  // the browser doesn't know it).
  export const formatCurrency = (amount: number) => {
    const code = currencyCode();
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: code,
        currencyDisplay: 'code',
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
      }).format(amount);
    } catch {
      return `${code} ${Number(amount || 0).toLocaleString()}`;
    }
  };

export  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { 
      hour: '2-digit', 
      minute: '2-digit',
      hour12: true,
      timeZone: APP_TIME_ZONE,
    });
};

// hook to get default currency from redux
export const useCurrency = () => {
  const currency = useAppSelector(state => state.currency);
  return currency;
}