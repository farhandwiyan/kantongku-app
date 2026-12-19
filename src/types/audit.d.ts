export type AuditPeriod =
  | "this_month"
  | "last_month"
  | "last_30_days"
  | "all_time";

export type FinancialAuditReport = {
  periodLabel: string;
  healthScore: number;
  healthStatus: "healthy" | "warning" | "critical";
  executiveSummary: string;
  cashflow: {
    totalIncome: number;
    totalExpense: number;
    netSavings: number;
    savingsRate: number;
    expenseChangePercent: number | null;
    transactionCount: number;
  };
  categoryBreakdown: {
    category: string;
    totalAmount: number;
    transactionCount: number;
    percentageOfExpense: number;
    status: "normal" | "high" | "overbudget";
  }[];
  highlights: {
    type: "anomaly" | "pattern" | "positive";
    title: string;
    detail: string;
  }[];
  recommendations: {
    title: string;
    action: string;
    estimatedMonthlySaving: number | null;
  }[];
  executedQueries: string[];
};
