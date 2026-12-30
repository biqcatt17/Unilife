import type { Expense } from "@/types";

export function convertLocalToUSD(amountLocal: number, rate: number): number {
  return Number((amountLocal / rate).toFixed(6));
}

export function getExpenseDisplayAmount(
  expense: Pick<Expense, "amountUSD" | "amountLocal" | "currencyCode">,
  displayCurrency: string,
  rate: number,
): number {
  if (expense.currencyCode === displayCurrency && Number.isFinite(expense.amountLocal)) {
    return expense.amountLocal!;
  }
  return expense.amountUSD * rate;
}
