"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { generateFinancialAudit } from "@/features/ai/audit";
import { cn, convertToIDR } from "@/lib/utils";
import { AuditPeriod, FinancialAuditReport } from "@/types/audit";
import { useMutation } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ChevronDownIcon,
  DatabaseIcon,
  LightbulbIcon,
  Loader2Icon,
  PiggyBankIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const PERIOD_OPTIONS: { value: AuditPeriod; label: string }[] = [
  { value: "this_month", label: "This Month" },
  { value: "last_month", label: "Last Month" },
  { value: "last_30_days", label: "Last 30 Days" },
  { value: "all_time", label: "All Time" },
];

const HEALTH_STATUS_STYLES: Record<
  FinancialAuditReport["healthStatus"],
  { label: string; text: string; scoreRing: string }
> = {
  healthy: {
    label: "Healthy",
    text: "text-emerald-700 dark:text-emerald-400",
    scoreRing: "border-emerald-500/40 bg-emerald-500/10",
  },
  warning: {
    label: "Warning",
    text: "text-amber-700 dark:text-amber-400",
    scoreRing: "border-amber-500/40 bg-amber-500/10",
  },
  critical: {
    label: "Needs Attention",
    text: "text-rose-700 dark:text-rose-400",
    scoreRing: "border-rose-500/40 bg-rose-500/10",
  },
};

const CATEGORY_STATUS_STYLES: Record<
  FinancialAuditReport["categoryBreakdown"][number]["status"],
  { label: string; text: string; bar: string }
> = {
  normal: {
    label: "Normal",
    text: "text-emerald-700 dark:text-emerald-400",
    bar: "bg-emerald-500",
  },
  high: {
    label: "High",
    text: "text-amber-700 dark:text-amber-400",
    bar: "bg-amber-500",
  },
  overbudget: {
    label: "Overbudget",
    text: "text-rose-700 dark:text-rose-400",
    bar: "bg-rose-500",
  },
};

const HIGHLIGHT_STYLES: Record<
  FinancialAuditReport["highlights"][number]["type"],
  { container: string; iconColor: string }
> = {
  anomaly: {
    container: "border-rose-500/30 bg-rose-500/5",
    iconColor: "text-rose-600 dark:text-rose-400",
  },
  pattern: {
    container: "border-amber-500/30 bg-amber-500/5",
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  positive: {
    container: "border-emerald-500/30 bg-emerald-500/5",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
};

function HighlightIcon({
  type,
  className,
}: {
  type: FinancialAuditReport["highlights"][number]["type"];
  className?: string;
}) {
  switch (type) {
    case "anomaly":
      return <AlertTriangleIcon className={className} />;
    case "positive":
      return <CheckCircle2Icon className={className} />;
    case "pattern":
    default:
      return <LightbulbIcon className={className} />;
  }
}

export default function FinancialAuditCard() {
  const [period, setPeriod] = useState<AuditPeriod>("this_month");
  const [report, setReport] = useState<FinancialAuditReport | null>(null);
  const [isSqlOpen, setIsSqlOpen] = useState(false);

  const { mutate, isPending, error } = useMutation({
    mutationFn: (selectedPeriod: AuditPeriod) =>
      generateFinancialAudit(selectedPeriod),
    onSuccess: (data) => {
      setReport(data);
      toast.success("Success generate financial audit");
    },
    onError: (err) => {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to generate financial audit.",
      );
    },
  });

  function handleRunAudit() {
    mutate(period);
  }

  const healthStyle = report
    ? HEALTH_STATUS_STYLES[report.healthStatus]
    : HEALTH_STATUS_STYLES.healthy;

  return (
    <Card className="relative w-full overflow-hidden">
      <CardHeader>
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <CardTitle className="flex items-center gap-2 text-xl">
            <ShieldCheckIcon className="size-5 text-primary" />
            AI Financial Audit
          </CardTitle>

          <div className="flex flex-row items-center gap-2">
            <Select
              value={period}
              onValueChange={(value) => setPeriod(value as AuditPeriod)}
              disabled={isPending}
            >
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Select period" />
              </SelectTrigger>
              <SelectContent>
                {PERIOD_OPTIONS.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button type="button" onClick={handleRunAudit} disabled={isPending}>
              {isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : report ? (
                <RefreshCwIcon className="size-4" />
              ) : (
                <SparklesIcon className="size-4" />
              )}
              <span className="hidden lg:inline">
                {report ? "Update" : "Generate"}
              </span>
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-6">
        {error && (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            {error instanceof Error
              ? error.message
              : "Failed to generate financial audit."}
          </div>
        )}

        {!report || isPending ? (
          <div className="flex h-70 items-center justify-center rounded-lg border-2 border-dashed">
            {isPending ? (
              <div className="flex flex-col items-center gap-2">
                <Loader2Icon className="size-8 animate-spin" />
                <span>AI is auditing your finances</span>
              </div>
            ) : (
              <span className="text-lg text-muted-foreground/50">
                Generate financial audit with AI
              </span>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Top Banner: Health Score & Executive Summary */}
            <div className="flex flex-col gap-4 rounded-xl border bg-muted/30 p-4 sm:flex-row sm:items-center">
              <div
                className={cn(
                  "flex size-20 shrink-0 flex-col items-center justify-center rounded-2xl border-2",
                  healthStyle.scoreRing,
                )}
              >
                <span
                  className={cn(
                    "text-2xl font-bold leading-none",
                    healthStyle.text,
                  )}
                >
                  {Math.round(report.healthScore)}
                </span>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  / 100
                </span>
              </div>

              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span className={cn("font-semibold", healthStyle.text)}>
                    {healthStyle.label}
                  </span>
                  <span>•</span>
                  <span>
                    Period:{" "}
                    <strong className="text-foreground">
                      {report.periodLabel}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    {report.cashflow.transactionCount} transactions analyzed
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-foreground">
                  {report.executiveSummary}
                </p>
              </div>
            </div>

            {/* 4 Cashflow Metrics */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Income</span>
                  <TrendingUpIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="mt-2 text-lg font-semibold">
                  {convertToIDR(report.cashflow.totalIncome)}
                </p>
              </div>

              <div className="rounded-xl border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Expenses</span>
                  <TrendingDownIcon className="size-4 text-rose-600 dark:text-rose-400" />
                </div>
                <p className="mt-2 text-lg font-semibold">
                  {convertToIDR(report.cashflow.totalExpense)}
                </p>
                {report.cashflow.expenseChangePercent !== null && (
                  <p
                    className={cn(
                      "mt-1 text-xs font-medium",
                      report.cashflow.expenseChangePercent > 0
                        ? "text-rose-600 dark:text-rose-400"
                        : "text-emerald-600 dark:text-emerald-400",
                    )}
                  >
                    {report.cashflow.expenseChangePercent > 0 ? "+" : ""}
                    {report.cashflow.expenseChangePercent.toFixed(1)}% vs
                    previous period
                  </p>
                )}
              </div>

              <div className="rounded-xl border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Net Savings</span>
                  <WalletIcon className="size-4 text-primary" />
                </div>
                <p
                  className={cn(
                    "mt-2 text-lg font-semibold",
                    report.cashflow.netSavings < 0 &&
                      "text-rose-600 dark:text-rose-400",
                  )}
                >
                  {convertToIDR(report.cashflow.netSavings)}
                </p>
              </div>

              <div className="rounded-xl border bg-card p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Savings Rate</span>
                  <PiggyBankIcon className="size-4 text-primary" />
                </div>
                <p className="mt-2 text-lg font-semibold">
                  {report.cashflow.savingsRate.toFixed(1)}%
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Target: ≥ 20%
                </p>
              </div>
            </div>

            {/* Category Breakdown & Highlights */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-3">
                <h3 className="text-sm font-semibold">Expenses by Category</h3>
                {report.categoryBreakdown.length === 0 ? (
                  <div className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                    No expense transactions in this period.
                  </div>
                ) : (
                  <div className="space-y-3 rounded-xl border p-4">
                    {report.categoryBreakdown.map((item) => {
                      const catStyle =
                        CATEGORY_STATUS_STYLES[item.status] ||
                        CATEGORY_STATUS_STYLES.normal;
                      const widthPercent = Math.min(
                        100,
                        Math.max(0, item.percentageOfExpense),
                      );
                      return (
                        <div key={item.category} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="truncate font-medium">
                              {item.category}
                            </span>
                            <span className="shrink-0 font-medium">
                              {convertToIDR(item.totalAmount)}
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                catStyle.bar,
                              )}
                              style={{ width: `${widthPercent}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>{item.transactionCount} transactions</span>
                            <span className="flex items-center gap-2">
                              <span className={cn("font-medium", catStyle.text)}>
                                {catStyle.label}
                              </span>
                              <span>{item.percentageOfExpense.toFixed(1)}%</span>
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-semibold">
                  Key Findings & Patterns
                </h3>
                <div className="space-y-2.5">
                  {report.highlights.map((highlight, index) => {
                    const style =
                      HIGHLIGHT_STYLES[highlight.type] ||
                      HIGHLIGHT_STYLES.pattern;
                    return (
                      <div
                        key={`${highlight.title}-${index}`}
                        className={cn(
                          "flex items-start gap-3 rounded-xl border p-3.5",
                          style.container,
                        )}
                      >
                        <HighlightIcon
                          type={highlight.type}
                          className={cn(
                            "mt-0.5 size-4 shrink-0",
                            style.iconColor,
                          )}
                        />
                        <div className="space-y-1">
                          <p className="text-sm font-medium leading-snug">
                            {highlight.title}
                          </p>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {highlight.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <Separator />

            {/* Actionable Recommendations */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">
                Actionable Recommendations
              </h3>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {report.recommendations.map((rec, index) => (
                  <div
                    key={`${rec.title}-${index}`}
                    className="flex flex-col justify-between gap-2 rounded-xl border bg-card p-4"
                  >
                    <div className="space-y-1.5">
                      <p className="text-sm font-medium leading-snug">
                        {index + 1}. {rec.title}
                      </p>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {rec.action}
                      </p>
                    </div>
                    {rec.estimatedMonthlySaving !== null &&
                      rec.estimatedMonthlySaving > 0 && (
                        <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          Est. saving: ~
                          {convertToIDR(rec.estimatedMonthlySaving)} / month
                        </p>
                      )}
                  </div>
                ))}
              </div>
            </div>

            {/* Educational SQL Inspector (Collapsible) */}
            {report.executedQueries.length > 0 && (
              <Collapsible open={isSqlOpen} onOpenChange={setIsSqlOpen}>
                <CollapsibleTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full justify-between text-xs text-muted-foreground"
                  >
                    <span className="flex items-center gap-2">
                      <DatabaseIcon className="size-3.5" />
                      View SQL queries executed via Supabase MCP (
                      {report.executedQueries.length})
                    </span>
                    <ChevronDownIcon
                      className={cn(
                        "size-4 transition-transform duration-200",
                        isSqlOpen && "rotate-180",
                      )}
                    />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="mt-3 space-y-2.5">
                  {report.executedQueries.map((sql, index) => (
                    <div key={index} className="space-y-1">
                      <p className="text-[11px] font-medium text-muted-foreground">
                        Query #{index + 1}
                      </p>
                      <pre className="overflow-x-auto rounded-lg border bg-muted/60 p-3 font-mono text-xs leading-relaxed">
                        <code>{sql}</code>
                      </pre>
                    </div>
                  ))}
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
