"use server";

import { Conversation } from "@/app/types/ai";
import { createAI } from "./instance";
import z from "zod";
import { createClient } from "@/lib/supabase/server";
import { findEmbedding, generateEmbedding } from "./embedding";
import { Transaction } from "@/app/types/transaction";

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

async function generalChat(conversation: Conversation[], isThinking?: boolean) {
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

async function personalizedChat(
  query: string,
  historyChat?: Conversation[],
  isThinking?: boolean,
) {
  const ai = createAI();
  const data = await findEmbedding(query);
  let contextData = ``;

  if (!data || data.length === 0) {
    contextData =
      "No transaction found that are similar or relevant to the question.";
  } else {
    contextData = data
      .map((transaction: Transaction) => {
        return JSON.stringify(transaction);
      })
      .join("\n");
  }

  const prompt = `
    <role>
      Your name is Fina. You are an AI Financial Analyst. You are helping the user analyze 
      their financial data using the RAG (Retrieval-Augmented Generation) technique.
    </role>

    <input>
      User Question: "${query}"
    </input>

    <context>
      Relevant Transaction data from the database (Ordered from most relevant):
      ${contextData}
    </context>

    <instruction>
      - Answer the user question ONLY based on the relevant transaction data above.
      - If there are calculations (total spending, average, etc), calculate them accurately based on the data.
      - Provide the answer in a neat, professional, yet easy-to-understand markdown format.
      - If there is no relevant data at all, state that the data is not availble in the history.
      - If user question is general and not need a data, response generally.
    </instruction>

    <constraints>
      - Don't answer in table format instead of markdown.
    </contraints>
  `;

  const response = await ai.models.generateContentStream({
    model: "gemini-3.5-flash",
    contents: [
      ...(historyChat ?? []),
      { role: "user", parts: [{ text: prompt }] },
    ],
    config: {
      thinkingConfig: {
        includeThoughts: isThinking,
      },
    },
  });

  return response;
}

export async function* handleChatStreaming(
  conversation: Conversation[],
  isThinking: boolean,
  mode: "general" | "personal",
) {
  let response;
  if (mode === "general") {
    response = await generalChat(conversation, isThinking);
  } else {
    response = await personalizedChat(
      conversation[conversation.length - 1].parts[0].text,
      conversation.slice(0, -1),
      isThinking,
    );
  }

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
}
