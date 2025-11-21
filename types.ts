export enum TranslationStyle {
  AUTO = "智能匹配 (Auto Detect)",
  ACADEMIC = "学术严谨 (Academic)",
  BUSINESS = "商务正式 (Business)",
  LITERARY = "文学优美 (Literary)",
  TECHNICAL = "技术精准 (Technical)",
  NEWS = "新闻报道 (Journalistic)",
  CASUAL = "日常口语 (Conversational)"
}

export enum AiModel {
  GEMINI_2_5_FLASH = "gemini-2.5-flash",
  GEMINI_3_PRO = "gemini-3-pro-preview",
  GEMINI_2_0_FLASH = "gemini-2.0-flash",
  GEMINI_FLASH_LITE = "gemini-2.5-flash-lite-preview-02-05"
}

export interface VocabItem {
  word: string;
  meaning: string;
  etymology?: string;
  usage?: string;
}

export interface GrammarAnalysis {
  sentenceType: string;
  tense: string;
  components: string;
  analysis: string;
}

export interface SentenceAnalysis {
  original: string;
  translation: string;
  grammar: GrammarAnalysis;
  vocabulary: VocabItem[];
}

export interface Summary {
  grammarPoints: string[];
  vocabList: string[];
  tips: string[];
}

export interface AnalysisResult {
  translation: string;
  sentences: SentenceAnalysis[];
  summary: Summary;
}

export interface ProcessingState {
  isLoading: boolean;
  error: string | null;
}

export interface UserHighlight {
  start: number;
  end: number;
  text: string;
  color?: string; // default to yellow/indigo-200
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  preview: string;
  style: TranslationStyle;
  context?: string;
  result: AnalysisResult;
  inputType: 'text' | 'file';
  highlights?: Record<string, UserHighlight[]>; // key: fieldId (e.g., "translation", "sentence-0-analysis")
}