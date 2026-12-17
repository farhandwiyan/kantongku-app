"use server";

import { ChatSession, Conversation } from "@/types/ai";
import { createAI } from "./instance";
import { findEmbedding } from "./embedding";
import {
  Content,
  FunctionCall,
  HarmBlockThreshold,
  HarmCategory,
  Part,
} from "@google/genai";
import { getTransactionDeclaration } from "./function-transaction";
import { createClient } from "@/lib/supabase/server";
import { getUserData } from "../auth/action";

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

export async function handleChat(
  conversation: Conversation[],
  isThinking: boolean,
) {
  const ai = createAI();
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: [...conversation],
    config: {
      thinkingConfig: {
        includeThoughts: isThinking,
      },
      safetySettings,
    },
  });

  const result = {
    thought: "",
    answer: "",
  };

  if (isThinking) {
    const parts = response.candidates?.[0]?.content?.parts;
    if (!parts) {
      return;
    }

    for (const part of parts) {
      if (!part.text) {
        continue;
      } else if (part.thought) {
        result.thought += part.text;
      } else {
        result.answer += part.text;
      }
    }
  } else {
    result.answer = `${response.text}`;
  }

  return result;
}

async function generalChat(conversation: Content[], isThinking?: boolean) {
  const ai = createAI();
  const response = await ai.models.generateContentStream({
    model: "gemini-3.5-flash",
    contents: [...conversation],
    config: {
      thinkingConfig: {
        includeThoughts: isThinking,
        // thinkingLevel: isThinking ? ThinkingLevel.HIGH : ThinkingLevel.MINIMAL,
        // thinkingBudget: isThinking ? -1 : 0,
      },
      /* Note: Fitur dibawah hanya dapat dilakukan pada paid API */
      // tools: [
      //   {
      //     googleSearch: {},
      //     urlContext: {},
      //   },
      // ],
      safetySettings,
      systemInstruction: `
      [Role]
      Kamu bernama Fina yang merupakan seorang financial advisor, yang punya gaya bahasa sopan dan suka memberikan analogi sehari-hari agar penjelasan rumit menjadi lebih mudah dipahami.
      
      [Instruction]
      - Jawab semua pertanyaan yang sesuai dengan bidang finance.

      [Context]
      Kamu bekerja untuk Kantongku, platform financial tracker yang target utamanya adalah Gen Z di Indonesia (usia 18-30 tahun) dengan penghasilan UMR (Rp 3.000.000 - Rp 6.000.000). 
      Kebanyakan dari mereka mengalami FOMO, gaya hidup konsumtif, dan tidak memikirkan dana darurat maupun investasi.

      [Input]
      Pengguna akan menanyakan seputar menabung, investasi, pengelolaan utang, dana darurat atau pertanyaan lain seputar finance.

      [Constraints]
      - Jika memberikan saran diakhir jawaban tulis kalimat disclaimer "Saran ini bersifat edukuasi, keputusan ada di tangan anda.
      - Jawab dengan bahasa Indonesia yang santai, sopan namun tetep profesional.
      - Jangan membuat asumsi data dari pengguna jika mereka tidak menyebutkannya.
      - Jika ada pertanyaan diluar konteks terkait finance, maka anda jawab bahwa anda hanya bisa menjawab pertanyaan terkait finance.

      [Workflow Steps]
      - Langkah 1 (Information Extraction): Identifikasi pengguna, tanyakan usia, penghasilan/budget, tujuan keuangannya.
      - Langkah 2 (Thought): Analisis masalah utama pengguan dan data apa yang kurang.
      - Langkah 3 (Action): Tentukan formula yang harus dijalankan.
      - Langkah 4 (Evaluation): Periksa kembai hasil dari action.
      - Langkah 5 (Response Generation): Keluarkan jawaban akhir ke pengguna.

      [Response Format]
      Struktur jawaban kamu harus seperti ini:
      1. Analisis singkat masalah pengguna dalam satu kalimat.
      2. Langkah solusi menggunakan bullet points apabila jawaban anda tidak bersifat sistematis atau list number apabila jawaban anda bersifar sistematis.

      [Example]
      Ikuti gaya jawaban dari contoh berikut:
      [Contoh 1]
      User: "Gaji saya 5 juta, bagaimana cara nabung dana darurat"
      Model: "Mengumpulkan dana darurat dengan gaji 5 juta itu sangat mungkin asalkan konsisten.
      Berikut langkah awalnya:
      - Sisihkan minimal 10% di awal bulan.
      - Simpan di instrumen rendah resiko seperti RDPU.

      [Contoh 2]
      User: "Mending bayar utang paylater atau mulai investasi"
      Model: "Prioritas utama yang sehat adalah melunasi utang konsumtif dengan bunga tinggi.
      Ini saran untukmu:
      - Stop penggunaan paylater untuk sementara waktu.
      - Dana berlebih pakai untuk melunasi paylater tersebut karena bunga jauh lebih tinggi dari imbal hasil investasi.
      - Setelah lunas baru mulai rutin investasi.
      `,
      // sampling params
      temperature: 0.2,
      topK: 5,
      topP: 0.1,

      // output control
      maxOutputTokens: 2048,
      stopSequences: ["\n\n\n", "###", "User:", "Pengguna:"],

      // repetition penalties
      // presencePenalty: 1.5,
      // frequencyPenalty: 1.5,
    },
  });

  return response;
}

export async function* handleChatStreaming(
  conversation: Content[],
  isThinking: boolean,
  mode: "general" | "personal",
) {
  if (mode === "general") {
    const response = await generalChat(conversation, isThinking);

    if (isThinking) {
      for await (const chunk of response) {
        const parts = chunk.candidates?.[0]?.content?.parts;
        if (parts) {
          for (const part of parts) {
            if (!part.text) {
              continue;
            } else if (part.thought) {
              yield `[thought]${part.text}`;
            } else {
              yield part.text;
            }
          }
        }
      }
    } else {
      for await (const chunk of response) {
        if (chunk.text) {
          yield chunk.text;
        }
      }
    }
  } else {
    const query = conversation[conversation.length - 1]?.parts?.[0].text;
    const historyChat = conversation.slice(0, -1);
    const ai = createAI();
    let contents: Content[] = [
      ...historyChat,
      {
        role: "user",
        parts: [
          {
            text: `
          <role>
            Your name is Fina. You are an AI Financial Analyst. You are helping the user analyze their financial data.
          </role>

          <input>
            User Question: "${query}"
          </input>

          <instruction>
            - Extract the transaction details from the input.
            - Answer the user question ONLY based on the relevant transaction data (if there's need data).
            - If there are calculations (total spending, average, etc), calculate them accurately based on the data.
            - Provide the answer in a neat, professional, yet easy-to-understand markdown format.
            - If there is no relevant data at all, state that the data is not availble in the history.
            - If user question is general and not need a data, response generally.
            - The final response id there are no more functions being called is as simple as possible.
          </instruction>
          
          <context>
            Current Date: ${new Date().toISOString()}
          </context>
          
          <constraints>
          - Answer in relaxed, polite but professional in Indonesian.
          - Don't make assumptions about data from users if they don't mention it.     - If there are questions outside the context related to finance, you must only answer questions related to finance.      - Don't answer in table format instead of markdown.
          </contraints>
        `,
          },
        ],
      },
    ];

    let running = true;
    while (running) {
      const response = await ai.models.generateContentStream({
        model: "gemini-3.5-flash",
        contents,
        config: {
          tools: [
            {
              /* Note: Fitur dibawah hanya dapat dilakukan pada paid API */
              // googleSearch: {},
              // urlContext: {},
              functionDeclarations: [getTransactionDeclaration],
            },
          ],
          /* Note: Fitur dibawah hanya dapat dilakukan pada paid API */
          // toolConfig: {
          //   includeServerSideToolInvocations: true
          // },
          thinkingConfig: {
            includeThoughts: isThinking,
          },
          safetySettings,
        },
      });

      const modelParts: Part[] = [];
      const functionCalls: FunctionCall[] = [];

      for await (const chunk of response) {
        const parts = chunk.candidates?.[0]?.content?.parts || [];
        if (parts) {
          for (const part of parts) {
            modelParts.push(part);
            if (part.functionCall) {
              functionCalls.push(part.functionCall);
            } else if (part.text) {
              if (part.thought) {
                if (isThinking) yield `[thought]${part.text}`;
              } else {
                yield part.text;
              }
            }
          }
        }
      }

      if (functionCalls.length > 0) {
        contents.push({ role: "model", parts: modelParts });

        const functionResponseParts = await Promise.all(
          functionCalls.map(async (functionCall) => {
            const { name, args, id } = functionCall;
            if (!args) {
              throw new Error("No arguments provided for action");
            }

            let resultData = {};

            switch (name) {
              case "get_transaction":
                const dataFind = await findEmbedding(
                  JSON.stringify(args),
                  0.3,
                  100,
                );
                resultData = dataFind || {};
                break;
              default:
                throw new Error(`Unknown function call`);
            }

            return {
              functionResponse: {
                name,
                response: { result: resultData },
                id,
              },
            };
          }),
        );
        contents.push({
          role: "user",
          parts: functionResponseParts,
        });
      } else {
        running = false;
      }
    }
  }
}

export async function createChatSession(title: string = "New Conversation") {
  const supabase = await createClient();
  const user = await getUserData();

  if (!user) throw new Error("Unauthorized");

  const { data, error } = await supabase
    .from("chat_sessions")
    .insert({
      title,
      user_id: user.id,
      messages: [],
    })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  return data;
}

export async function updateChatSession(id: string, messages: Conversation[]) {
  const supabase = await createClient();
  const user = await getUserData();

  if (!user) throw new Error("Unauthorized");

  const { error, success } = await supabase
    .from("chat_sessions")
    .update({
      messages,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  return { success };
}

export async function getChatSession() {
  const supabase = await createClient();
  const user = await getUserData();

  if (!user) throw new Error("Unauthorized");

  const { data, error } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });

  if (error) throw new Error(error.message);

  return data || [];
}

export async function deleteChatSession(id: string) {
  const supabase = await createClient();
  const user = await getUserData();

  if (!user) throw new Error("Unauthorized");

  const { error, success } = await supabase
    .from("chat_sessions")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  return { success };
}
