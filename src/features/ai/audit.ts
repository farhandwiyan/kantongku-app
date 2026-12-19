"use server";

import { ENVIRONMENT } from "@/config/environment";
import { AuditPeriod, FinancialAuditReport } from "@/types/audit";
import {
  Content,
  FunctionCall,
  FunctionDeclaration,
  HarmBlockThreshold,
  HarmCategory,
  Part,
  Schema,
  Type,
} from "@google/genai";
import { Client } from "@modelcontextprotocol/sdk/client";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp";
import { getUserData } from "../auth/action";
import { createAI } from "./instance";

const safetySettings = [
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_JAILBREAK,
    threshold: HarmBlockThreshold.BLOCK_LOW_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
];

const ALLOWED_MCP_TOOLS = new Set(["execute_sql"]);
const MAX_TOOL_ITERATIONS = 4;

type PeriodRange = {
  periodLabel: string;
  startDate: string | null;
  endDate: string | null;
  prevStartDate: string | null;
  prevEndDate: string | null;
};

function formatDateYMD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatMonthYear(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function getPeriodDateRanges(period: AuditPeriod): PeriodRange {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (period) {
    case "this_month": {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      const prevStart = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const prevEnd = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        periodLabel: formatMonthYear(start),
        startDate: formatDateYMD(start),
        endDate: formatDateYMD(today),
        prevStartDate: formatDateYMD(prevStart),
        prevEndDate: formatDateYMD(prevEnd),
      };
    }

    case "last_month": {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      const prevStart = new Date(today.getFullYear(), today.getMonth() - 2, 1);
      const prevEnd = new Date(today.getFullYear(), today.getMonth() - 1, 0);
      return {
        periodLabel: formatMonthYear(start),
        startDate: formatDateYMD(start),
        endDate: formatDateYMD(end),
        prevStartDate: formatDateYMD(prevStart),
        prevEndDate: formatDateYMD(prevEnd),
      };
    }

    case "last_30_days": {
      const start = new Date(today);
      start.setDate(start.getDate() - 29);

      const prevEnd = new Date(start);
      prevEnd.setDate(prevEnd.getDate() - 1);

      const prevStart = new Date(prevEnd);
      prevStart.setDate(prevStart.getDate() - 29);

      return {
        periodLabel: "Last 30 Days",
        startDate: formatDateYMD(start),
        endDate: formatDateYMD(today),
        prevStartDate: formatDateYMD(prevStart),
        prevEndDate: formatDateYMD(prevEnd),
      };
    }

    case "all_time":
    default:
      return {
        periodLabel: "All Time",
        startDate: null,
        endDate: null,
        prevStartDate: null,
        prevEndDate: null,
      };
  }
}

function cleanSchemaForGemini(schema: unknown): Record<string, unknown> {
  if (!schema || typeof schema !== "object") return {};

  const rest = { ...(schema as Record<string, unknown>) };
  delete rest.$schema;
  delete rest.schema;
  delete rest.exclusiveMinimum;
  delete rest.exclusiveMaximum;
  delete rest.additionalProperties;

  if (rest.properties && typeof rest.properties === "object") {
    const properties: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(
      rest.properties as Record<string, unknown>,
    )) {
      properties[key] = cleanSchemaForGemini(val);
    }
    rest.properties = properties;
  }

  if (rest.items && typeof rest.items === "object") {
    rest.items = cleanSchemaForGemini(rest.items);
  }

  return rest;
}

function validateAuditSql(rawSql: string, userId: string): string {
  const cleaned = rawSql.trim().replace(/;+\s*$/, "").trim();

  if (!cleaned) {
    throw new Error("SQL query cannot be empty.");
  }

  if (cleaned.includes("--") || cleaned.includes("/*")) {
    throw new Error("SQL comments (-- or /* */) are not allowed.");
  }

  if (cleaned.includes(";")) {
    throw new Error("Only a single SELECT/WITH statement is allowed.");
  }

  if (!/^(select|with)\b/i.test(cleaned)) {
    throw new Error("Query must start with SELECT or WITH (read-only).");
  }

  if (
    /\b(insert|update|delete|drop|alter|truncate|create|grant|revoke|copy|pg_sleep|execute|call|do)\b/i.test(
      cleaned,
    )
  ) {
    throw new Error("Query contains forbidden write or DDL statements.");
  }

  if (
    /\b(auth|pg_catalog|information_schema)\s*\./i.test(cleaned) ||
    /\bchat_sessions\b/i.test(cleaned)
  ) {
    throw new Error("Query may only access public.transactions.");
  }

  if (/\bembedding\b/i.test(cleaned)) {
    throw new Error("The embedding column cannot be selected in audit queries.");
  }

  if (!cleaned.toLowerCase().includes(userId.toLowerCase())) {
    throw new Error(
      `Query must filter by user_id = '${userId}' for user data isolation.`,
    );
  }

  return cleaned;
}

const AUDIT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    periodLabel: {
      type: Type.STRING,
      description: "Audit period label in English",
    },
    healthScore: {
      type: Type.NUMBER,
      description: "Financial health score from 0 to 100",
    },
    healthStatus: {
      type: Type.STRING,
      enum: ["healthy", "warning", "critical"],
      description: "Financial health status",
    },
    executiveSummary: {
      type: Type.STRING,
      description:
        "Concise 2-3 sentence executive summary in relaxed, polite, professional Indonesian (Bahasa Indonesia)",
    },
    cashflow: {
      type: Type.OBJECT,
      properties: {
        totalIncome: { type: Type.NUMBER },
        totalExpense: { type: Type.NUMBER },
        netSavings: { type: Type.NUMBER },
        savingsRate: {
          type: Type.NUMBER,
          description: "Savings percentage relative to income (e.g. 25.5)",
        },
        expenseChangePercent: {
          type: Type.NUMBER,
          nullable: true,
          description:
            "Percentage expense change vs previous period, or null if no comparison data exists",
        },
        transactionCount: { type: Type.NUMBER },
      },
      required: [
        "totalIncome",
        "totalExpense",
        "netSavings",
        "savingsRate",
        "expenseChangePercent",
        "transactionCount",
      ],
    },
    categoryBreakdown: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          category: { type: Type.STRING },
          totalAmount: { type: Type.NUMBER },
          transactionCount: { type: Type.NUMBER },
          percentageOfExpense: { type: Type.NUMBER },
          status: {
            type: Type.STRING,
            enum: ["normal", "high", "overbudget"],
          },
        },
        required: [
          "category",
          "totalAmount",
          "transactionCount",
          "percentageOfExpense",
          "status",
        ],
      },
    },
    highlights: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: {
            type: Type.STRING,
            enum: ["anomaly", "pattern", "positive"],
          },
          title: {
            type: Type.STRING,
            description: "Short finding title in Indonesian (Bahasa Indonesia)",
          },
          detail: {
            type: Type.STRING,
            description:
              "Concise explanation of the finding in Indonesian (Bahasa Indonesia)",
          },
        },
        required: ["type", "title", "detail"],
      },
    },
    recommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description:
              "Short recommendation title in Indonesian (Bahasa Indonesia)",
          },
          action: {
            type: Type.STRING,
            description:
              "Concrete, actionable step in Indonesian (Bahasa Indonesia)",
          },
          estimatedMonthlySaving: {
            type: Type.NUMBER,
            nullable: true,
            description:
              "Estimated monthly saving amount in IDR, or null if not applicable",
          },
        },
        required: ["title", "action", "estimatedMonthlySaving"],
      },
    },
  },
  required: [
    "periodLabel",
    "healthScore",
    "healthStatus",
    "executiveSummary",
    "cashflow",
    "categoryBreakdown",
    "highlights",
    "recommendations",
  ],
};

export async function generateFinancialAudit(
  period: AuditPeriod = "this_month",
): Promise<FinancialAuditReport> {
  const user = await getUserData();
  const accessToken = ENVIRONMENT.supabasePAT;

  if (!accessToken) {
    throw new Error(
      "SUPABASE_PAT is not configured in .env.local. Please add a Scoped Read-Only Supabase Personal Access Token.",
    );
  }

  const supabaseUrl = ENVIRONMENT.supabaseUrl;
  let projectRef: string | undefined;
  if (supabaseUrl) {
    const hostname = new URL(supabaseUrl).hostname;
    const ref = hostname.split(".")[0];
    if (ref && ref !== "localhost") {
      projectRef = ref;
    }
  }

  const mcpUrl = new URL("https://mcp.supabase.com/mcp");
  if (projectRef) {
    mcpUrl.searchParams.set("project_ref", projectRef);
  }
  mcpUrl.searchParams.set("read_only", "true");
  mcpUrl.searchParams.set("features", "database");

  const transport = new StreamableHTTPClientTransport(mcpUrl, {
    requestInit: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });

  const client = new Client(
    { name: "kantongku-audit-client", version: "1.0.0" },
    { capabilities: {} },
  );

  await client.connect(transport);

  try {
    const { tools } = await client.listTools();
    const functionDeclarations: FunctionDeclaration[] = tools
      .filter((tool) => ALLOWED_MCP_TOOLS.has(tool.name))
      .map((tool) => ({
        name: tool.name,
        description: tool.description,
        parameters: cleanSchemaForGemini(tool.inputSchema) as Schema,
      }));

    if (functionDeclarations.length === 0) {
      throw new Error(
        "Supabase MCP server did not expose execute_sql. Check Database: Read permission on your SUPABASE_PAT.",
      );
    }

    const ai = createAI();
    const range = getPeriodDateRanges(period);
    const executedQueries: string[] = [];

    const periodClauseInstruction =
      range.startDate && range.endDate
        ? `Active period: ${range.periodLabel} (${range.startDate} to ${range.endDate}).
Previous comparison period: ${range.prevStartDate} to ${range.prevEndDate}.`
        : `Active period: ${range.periodLabel} (no date filter; include the user's entire transaction history).
Previous comparison period: none (expenseChangePercent must be null).`;

    const contents: Content[] = [
      {
        role: "user",
        parts: [
          {
            text: `You are Fina, an AI Financial Analyst for Kantongku.
Your task in PHASE 1 is to gather accurate financial aggregation data for the user via the \`execute_sql\` tool.

Available table schema (ONLY use this table):
public.transactions (
  id uuid,
  type text, -- 'income' or 'expense'
  category text,
  amount numeric,
  description text,
  date date,
  user_id uuid,
  created_at timestamptz
)

STRICT rules for every SQL query:
1. Every \`execute_sql\` call must be a SINGLE SELECT or WITH statement (no multiple semicolons and no SQL comments \`--\` or \`/* */\`).
2. Every query MUST filter by \`user_id = '${user.id}'\`.
3. NEVER select or reference the \`embedding\` column, \`chat_sessions\` table, or system schemas (\`auth.\`, \`pg_catalog.\`, \`information_schema.\`).

${periodClauseInstruction}

Run 2 to 3 concise SQL aggregation queries using \`execute_sql\` to collect:
1. Cashflow summary for the active period (and previous comparison period if applicable): total income, total expense, and transaction count.
2. Expense breakdown by category in the active period: category, COUNT(*) AS tx_count, SUM(amount) AS total_amount, AVG(amount) AS avg_amount, MAX(amount) AS max_amount (ordered descending by total_amount).
3. Top 5 largest expenses (description, category, amount, date), recurring expense descriptions (frequency >= 2), and weekday vs weekend or weekly spending patterns in the active period.

Once all required data is gathered, provide a brief factual summary of the numbers.`,
          },
        ],
      },
    ];

    // Phase 1: Agentic SQL Gathering Loop via Supabase Remote MCP
    for (let iteration = 0; iteration < MAX_TOOL_ITERATIONS; iteration++) {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents,
        config: {
          tools: [{ functionDeclarations }],
          safetySettings,
        },
      });

      const modelParts: Part[] = response.candidates?.[0]?.content?.parts || [];
      const functionCalls: FunctionCall[] = modelParts
        .filter((part): part is Part & { functionCall: FunctionCall } =>
          Boolean(part.functionCall),
        )
        .map((part) => part.functionCall);

      if (modelParts.length > 0) {
        contents.push({ role: "model", parts: modelParts });
      }

      if (functionCalls.length === 0) {
        break;
      }

      const functionResponseParts: Part[] = await Promise.all(
        functionCalls.map(async (functionCall) => {
          const toolName = functionCall.name || "";

          if (!ALLOWED_MCP_TOOLS.has(toolName)) {
            return {
              functionResponse: {
                name: toolName,
                id: functionCall.id,
                response: {
                  error: `Tool '${toolName}' is not allowed for financial audits.`,
                },
              },
            };
          }

          const rawArgs = (functionCall.args || {}) as Record<string, unknown>;
          const rawSql = String(rawArgs.query ?? "");

          try {
            const validSql = validateAuditSql(rawSql, user.id);
            executedQueries.push(validSql);

            const toolResult = await client.callTool({
              name: toolName,
              arguments: {
                ...rawArgs,
                query: validSql,
              },
            });

            return {
              functionResponse: {
                name: toolName,
                id: functionCall.id,
                response: { result: toolResult },
              },
            };
          } catch (error) {
            return {
              functionResponse: {
                name: toolName,
                id: functionCall.id,
                response: {
                  error:
                    error instanceof Error
                      ? error.message
                      : "Failed to execute SQL query.",
                },
              },
            };
          }
        }),
      );

      contents.push({
        role: "user",
        parts: functionResponseParts,
      });
    }

    // Phase 2: Structured JSON Report Synthesis (without tools)
    contents.push({
      role: "user",
      parts: [
        {
          text: `Now PHASE 2: Based strictly on the SQL query results above, synthesize the final financial audit report as valid JSON matching the schema.

Scoring & writing guidelines (write \`executiveSummary\`, \`highlights\` title/detail, and \`recommendations\` title/action in relaxed, polite, professional Indonesian / Bahasa Indonesia ala Fina; keep \`periodLabel\` and exact \`category\` names as-is; currency is Rupiah / Rp):
- \`periodLabel\`: use "${range.periodLabel}".
- \`cashflow\`: use exact numbers from the SQL queries. \`netSavings = totalIncome - totalExpense\`. \`savingsRate\` is \`(netSavings / totalIncome) * 100\` (use \`0\` if \`totalIncome === 0\`). \`expenseChangePercent\` is \`((curr - prev) / prev) * 100\`, or \`null\` if period is "All Time" or previous period expense is 0.
- \`healthScore\` (0-100) & \`healthStatus\`:
  - \`healthy\` (75-100): savingsRate >= 20% and balanced spending.
  - \`warning\` (45-74): thin savingsRate (0-19%) or one category dominates (>35% of spending).
  - \`critical\` (0-44): expenses exceed income (deficit).
- \`categoryBreakdown\`: set status \`overbudget\` if share > 35% of total expenses, \`high\` if 20-35%, and \`normal\` if < 20%. Order descending by totalAmount.
- \`highlights\`: 2-4 concrete observations in Indonesian (largest anomaly, recurring pattern/latte factor, weekend spike, or positive habit).
- \`recommendations\`: 3-4 actionable saving recommendations in Indonesian referencing the user's real categories & figures, with \`estimatedMonthlySaving\` in IDR (or \`null\` if not estimable).
- Special case if \`transactionCount === 0\`: set \`healthScore: 0\`, \`healthStatus: "warning"\`, all cashflow numbers \`0\`, \`expenseChangePercent: null\`, \`categoryBreakdown: []\`, 1 informative highlight in Indonesian stating no transactions were recorded in this period, and 2-3 practical getting-started recommendations in Indonesian with \`estimatedMonthlySaving: null\`.`,
        },
      ],
    });

    const synthesisResponse = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents,
      config: {
        responseMimeType: "application/json",
        responseSchema: AUDIT_RESPONSE_SCHEMA,
        safetySettings,
      },
    });

    if (!synthesisResponse.text) {
      throw new Error("Failed to generate financial audit.");
    }

    const parsed = JSON.parse(synthesisResponse.text) as Omit<
      FinancialAuditReport,
      "executedQueries"
    >;

    return {
      ...parsed,
      periodLabel: parsed.periodLabel || range.periodLabel,
      executedQueries,
    };
  } finally {
    await client.close();
  }
}
