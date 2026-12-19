/** The single money formatter. Campaign funds are kept in thousands of (fictional) shekels, shown as ₪12K everywhere. */
export const fmtMoney = (thousands: number): string => `₪${Math.round(thousands * 10) / 10}K`
