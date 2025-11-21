import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AnalysisResult, TranslationStyle } from "../types";

const ANALYSIS_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    translation: {
      type: Type.STRING,
      description: "The full professional translation of the entire text matching the requested style.",
    },
    sentences: {
      type: Type.ARRAY,
      description: "A detailed breakdown of each sentence in the text.",
      items: {
        type: Type.OBJECT,
        properties: {
          original: { type: Type.STRING, description: "The original English sentence." },
          translation: { type: Type.STRING, description: "The translation of this specific sentence." },
          grammar: {
            type: Type.OBJECT,
            properties: {
              sentenceType: { type: Type.STRING, description: "Simple, Compound, Complex, etc. (in Chinese)" },
              tense: { type: Type.STRING, description: "The primary tense(s) used (in Chinese)." },
              components: { type: Type.STRING, description: "Subject, Predicate, Object, etc. (in Chinese)" },
              analysis: { type: Type.STRING, description: "Detailed grammatical explanation (clauses, special structures) in Chinese." },
            },
            required: ["sentenceType", "tense", "components", "analysis"],
          },
          vocabulary: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                meaning: { type: Type.STRING, description: "Meaning in Chinese." },
                etymology: { type: Type.STRING, description: "Origin or root breakdown in Chinese." },
                usage: { type: Type.STRING, description: "Usage context or collocation in Chinese." },
              },
              required: ["word", "meaning", "etymology", "usage"],
            },
          },
        },
        required: ["original", "translation", "grammar", "vocabulary"],
      },
    },
    summary: {
      type: Type.OBJECT,
      properties: {
        grammarPoints: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Key grammar points in Chinese." },
        vocabList: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Key vocabulary list in Chinese." },
        tips: { type: Type.ARRAY, items: { type: Type.STRING }, description: "Learning tips in Chinese." },
      },
      required: ["grammarPoints", "vocabList", "tips"],
    },
  },
  required: ["translation", "sentences", "summary"],
};

export const analyzeContent = async (
  text: string | null,
  file: File | null,
  style: TranslationStyle,
  context: string,
  model: string = "gemini-2.5-flash"
): Promise<AnalysisResult> => {
  try {
    if (!process.env.API_KEY) {
      throw new Error("API Key is missing. Please check your environment configuration.");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    // Determine the specific style instruction based on the user selection
    const styleInstruction = style === TranslationStyle.AUTO
      ? "First, analyze the input content to determine the most appropriate translation style (e.g. Academic, Business, Literary, Technical, Journalistic, or Conversational). Then, translate the content into Simplified Chinese using that optimal style."
      : `Translate the content into Simplified Chinese using the following style: ${style}.`;

    const contextInstruction = context 
      ? `\n      *** CRITICAL CONTEXT INSTRUCTION ***: 
      The user has explicitly defined the domain/context as: "${context}".
      1. TERMINOLOGY: You MUST use specialized, professional terminology appropriate for this specific domain (e.g., if "Medical", use precise Chinese medical terms).
      2. TONE: Adjust the translation tone to perfectly match the target audience or setting implied by this context.
      3. EXPLANATIONS: In the 'vocabulary' and 'grammar' analysis sections, focus your explanations on how language is used within this specific "${context}" domain.` 
      : "";

    const systemInstruction = `
      You are an expert linguist and professional translator specializing in English-to-Chinese translation and analysis.
      Your goal is to help the user learn English by providing:
      1. ${styleInstruction}
      2. A deep-dive grammatical analysis of every sentence.
      3. Detailed vocabulary explanations including etymology and usage.
      4. If audio or video is provided, first transcribe it accurately to English, then analyze the transcription.
      ${contextInstruction}
      
      Formatting Rules:
      - Use Markdown bold syntax (**content**) to highlight key terms, idioms, difficult vocabulary, or important grammar points within the 'translation', 'analysis', 'meaning', and 'summary' fields.
      - Highlighting is CRITICAL for the user to quickly identify important information.
      - Do NOT use bolding in the 'original' English text.

      CRITICAL INSTRUCTION: 
      - The 'translation' fields must be in natural, professional Simplified Chinese.
      - All analysis, grammar explanations, sentence types, component names, vocabulary meanings, etymology, usage notes, and summary tips MUST be in Simplified Chinese.
      - Only the 'original' English sentence and the 'word' field should remain in English.
    `;

    const prompt = text 
      ? `Analyze the following text: "${text}"`
      : `Transcribe and analyze the attached media file.`;

    const parts: any[] = [{ text: prompt }];

    if (file) {
      // Handle text files specifically to allow for large document processing as direct text context
      if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
        const textContent = await file.text();
        parts.push({ text: `Content of file '${file.name}':\n${textContent}` });
      } else {
        const base64Data = await fileToGenerativePart(file);
        parts.unshift({
          inlineData: {
            data: base64Data,
            mimeType: file.type,
          },
        });
      }
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: {
        parts: parts,
      },
      config: {
        systemInstruction: systemInstruction,
        responseMimeType: "application/json",
        responseSchema: ANALYSIS_SCHEMA,
      },
    });

    if (!response.text) {
      throw new Error("No response received from Gemini.");
    }

    return JSON.parse(response.text) as AnalysisResult;

  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
};

const fileToGenerativePart = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        // Remove the Data-URL prefix (e.g., "data:image/jpeg;base64,")
        const base64Data = reader.result.split(",")[1];
        resolve(base64Data);
      } else {
        reject(new Error("Failed to read file."));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};