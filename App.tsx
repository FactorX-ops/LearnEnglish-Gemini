import React, { useState, useEffect } from 'react';
import InputArea from './components/InputArea';
import AnalysisDisplay from './components/AnalysisDisplay';
import HistorySidebar from './components/HistorySidebar';
import SkeletonLoader from './components/SkeletonLoader';
import { analyzeContent } from './services/geminiService';
import { AnalysisResult, TranslationStyle, HistoryItem, UserHighlight, AiModel } from './types';

interface BatchStatus {
  current: number;
  total: number;
  filename: string;
  allFiles: string[];
}

const App: React.FC = () => {
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [currentHistoryId, setCurrentHistoryId] = useState<string | null>(null);
  const [batchStatus, setBatchStatus] = useState<BatchStatus | null>(null);
  
  // Settings State
  const [darkMode, setDarkMode] = useState(false);
  const [selectedModel, setSelectedModel] = useState<AiModel>(AiModel.GEMINI_2_5_FLASH);

  // Media Player State
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<string | null>(null);

  // Initialize State
  useEffect(() => {
    // History
    const savedHistory = localStorage.getItem('linguaMaster_history');
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error("Failed to parse history", e);
      }
    }

    // Theme
    const savedTheme = localStorage.getItem('linguaMaster_theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      setDarkMode(true);
    }

    // Model
    const savedModel = localStorage.getItem('linguaMaster_model');
    if (savedModel) {
      setSelectedModel(savedModel as AiModel);
    }
  }, []);

  // Handle Theme Change
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('linguaMaster_theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('linguaMaster_theme', 'light');
    }
  }, [darkMode]);

  // Handle Model Change
  const handleModelChange = (model: AiModel) => {
    setSelectedModel(model);
    localStorage.setItem('linguaMaster_model', model);
  };

  // Clean up media URL when component unmounts or media changes
  useEffect(() => {
    return () => {
      if (mediaUrl) {
        URL.revokeObjectURL(mediaUrl);
      }
    };
  }, [mediaUrl]);

  const handleAnalyze = async (text: string | null, files: File[], style: TranslationStyle, context: string, model: AiModel) => {
    setIsLoading(true);
    setError(null);
    setBatchStatus(null);
    setCurrentHistoryId(null);
    
    // Clear previous media
    if (mediaUrl) {
      URL.revokeObjectURL(mediaUrl);
      setMediaUrl(null);
      setMediaType(null);
    }
    
    // If batch processing files
    if (files.length > 0) {
       let lastResult: AnalysisResult | null = null;
       let lastFile: File | null = null;
       let lastId: string | null = null;
       const newHistoryItems: HistoryItem[] = [];
       const allFilenames = files.map(f => f.name);

       try {
         for (let i = 0; i < files.length; i++) {
           const file = files[i];
           setBatchStatus({
             current: i + 1,
             total: files.length,
             filename: file.name,
             allFiles: allFilenames
           });

           // Analyze current file
           const data = await analyzeContent(null, file, style, context, model);
           lastResult = data;
           lastFile = file;
           
           const newId = Date.now().toString() + Math.random().toString(36).substring(2, 9);
           lastId = newId;

           const newItem: HistoryItem = {
             id: newId,
             timestamp: Date.now(),
             preview: `文件: ${file.name}`,
             style: style,
             context: context,
             result: data,
             inputType: 'file',
             highlights: {}
           };
           
           newHistoryItems.unshift(newItem); // Add to temporary list
         }

         // Update state after loop
         if (lastResult) {
           setResult(lastResult);
           setCurrentHistoryId(lastId);
           if (lastFile) {
              const url = URL.createObjectURL(lastFile);
              setMediaUrl(url);
              setMediaType(lastFile.type);
           }
         }

         const updatedHistory = [...newHistoryItems, ...history];
         setHistory(updatedHistory);
         localStorage.setItem('linguaMaster_history', JSON.stringify(updatedHistory));

       } catch (err: any) {
         setError(`批量处理中断: ${err.message || "发生未知错误"}`);
       } finally {
         setIsLoading(false);
         setBatchStatus(null);
       }
       return;
    }

    // Single text analysis
    try {
      setResult(null); // Clear previous result visually
      const data = await analyzeContent(text, null, style, context, model);
      setResult(data);

      const newId = Date.now().toString() + Math.random().toString(36).substring(2, 9);
      setCurrentHistoryId(newId);

      const newItem: HistoryItem = {
        id: newId,
        timestamp: Date.now(),
        preview: text ? text.slice(0, 80) + (text.length > 80 ? '...' : '') : '转写内容',
        style: style,
        context: context,
        result: data,
        inputType: 'text',
        highlights: {}
      };

      const updatedHistory = [newItem, ...history];
      setHistory(updatedHistory);
      localStorage.setItem('linguaMaster_history', JSON.stringify(updatedHistory));

    } catch (err: any) {
      setError(err.message || "与 AI 通信时发生意外错误。");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectHistory = (item: HistoryItem) => {
    setResult(item.result);
    setCurrentHistoryId(item.id);
    setIsHistoryOpen(false);
    if (mediaUrl) {
      URL.revokeObjectURL(mediaUrl);
      setMediaUrl(null);
      setMediaType(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteHistory = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updatedHistory = history.filter(item => item.id !== id);
    setHistory(updatedHistory);
    localStorage.setItem('linguaMaster_history', JSON.stringify(updatedHistory));
    if (currentHistoryId === id) {
      setResult(null);
      setCurrentHistoryId(null);
    }
  };

  const handleSaveHighlight = (fieldId: string, newHighlight: UserHighlight) => {
    if (!currentHistoryId) return;

    const updatedHistory = history.map(item => {
      if (item.id === currentHistoryId) {
        const currentHighlights = item.highlights || {};
        const fieldHighlights = currentHighlights[fieldId] || [];
        
        return {
          ...item,
          highlights: {
            ...currentHighlights,
            [fieldId]: [...fieldHighlights, newHighlight]
          }
        };
      }
      return item;
    });

    setHistory(updatedHistory);
    localStorage.setItem('linguaMaster_history', JSON.stringify(updatedHistory));
  };

  const currentItem = history.find(h => h.id === currentHistoryId);
  const currentHighlights = currentItem?.highlights || {};

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans pb-10 sm:pb-20 selection:bg-indigo-100 dark:selection:bg-indigo-900 selection:text-indigo-700 dark:selection:text-indigo-200 overflow-x-hidden transition-colors duration-300">
      {/* Glass Header */}
      <header className="glass-header dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-40 transition-all duration-300">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3 group cursor-default">
            <div className="bg-gradient-to-br from-indigo-600 to-violet-600 text-white p-2 sm:p-2.5 rounded-xl shadow-lg shadow-indigo-200 dark:shadow-none transition-transform group-hover:scale-105 duration-300">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 sm:h-6 sm:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-white tracking-tight">LinguaMaster AI</h1>
              <p className="text-[8px] sm:text-[10px] text-slate-500 dark:text-slate-400 uppercase tracking-widest font-semibold hidden xs:block">Professional English Assistant</p>
            </div>
          </div>
          <div className="flex items-center gap-4 sm:gap-6">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500 font-medium bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></span>
              {selectedModel === AiModel.GEMINI_2_5_FLASH ? 'Gemini 2.5 Flash' : selectedModel === AiModel.GEMINI_3_PRO ? 'Gemini 3 Pro' : 'Gemini Flash Lite'}
            </div>
            
            {/* Theme Toggle */}
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="relative p-2 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-all duration-200 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-full focus:outline-none"
              title={darkMode ? "切换亮色模式" : "切换深色模式"}
            >
              {darkMode ? (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                </svg>
              )}
            </button>

            <button 
              onClick={() => setIsHistoryOpen(true)}
              className="relative p-2 text-slate-500 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400 transition-all duration-200 hover:bg-indigo-50 dark:hover:bg-slate-800 rounded-full focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              title="查看历史记录"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {history.length > 0 && (
                <span className="absolute top-1.5 right-1.5 block h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900 shadow-sm"></span>
              )}
            </button>
          </div>
        </div>
      </header>

      <HistorySidebar 
        isOpen={isHistoryOpen}
        onClose={() => setIsHistoryOpen(false)}
        history={history}
        onSelect={handleSelectHistory}
        onDelete={handleDeleteHistory}
      />

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        
        {/* Hero / Empty State */}
        {!result && !isLoading && !error && (
          <div className="mb-8 sm:mb-12 text-center py-6 sm:py-12 animate-fade-in-up">
            <h2 className="text-2xl sm:text-4xl md:text-5xl font-extrabold text-slate-800 dark:text-white mb-4 sm:mb-6 tracking-tight leading-tight">
              深度解析，<span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600 dark:from-indigo-400 dark:to-violet-400">精通英语</span>
            </h2>
            <p className="text-base sm:text-lg md:text-xl text-slate-500 dark:text-slate-400 max-w-3xl mx-auto leading-relaxed font-light px-2">
              无论是纯文本、音频还是视频，LinguaMaster 都能为您提供专业级翻译、<br className="hidden md:block" />精准的语法结构剖析，以及地道的词汇深度解读。
            </p>
            {history.length > 0 && (
              <div className="mt-6 sm:mt-8">
                 <button 
                    onClick={() => setIsHistoryOpen(true)}
                    className="text-indigo-600 dark:text-indigo-400 text-sm font-semibold hover:text-indigo-800 dark:hover:text-indigo-300 flex items-center justify-center gap-2 mx-auto transition-all hover:gap-3"
                 >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    继续上次的学习会话
                 </button>
              </div>
            )}
          </div>
        )}

        <InputArea 
           onAnalyze={handleAnalyze} 
           isLoading={isLoading} 
           selectedModel={selectedModel}
           onModelChange={handleModelChange}
        />

        {isLoading && (
          <div className="space-y-4">
            {batchStatus && (
               <div className="bg-white dark:bg-slate-900 border border-indigo-100 dark:border-indigo-900 rounded-2xl p-6 shadow-lg shadow-indigo-100 dark:shadow-none animate-fade-in-up">
                  <div className="flex justify-between items-end mb-2">
                     <h3 className="text-lg font-bold text-indigo-900 dark:text-indigo-300 flex items-center gap-2">
                        <span className="relative flex h-3 w-3">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                          <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
                        </span>
                        批量处理中...
                     </h3>
                     <span className="text-sm font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {batchStatus.current} / {batchStatus.total}
                     </span>
                  </div>
                  
                  <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 mb-4 overflow-hidden">
                    <div 
                      className="bg-gradient-to-r from-indigo-500 to-violet-500 h-2.5 rounded-full transition-all duration-500 ease-out" 
                      style={{ width: `${(batchStatus.current / batchStatus.total) * 100}%` }}
                    ></div>
                  </div>

                  <div className="flex items-center gap-3 bg-indigo-50 dark:bg-indigo-900/20 p-3 rounded-xl border border-indigo-100 dark:border-indigo-800/50">
                    <div className="w-8 h-8 flex items-center justify-center bg-white dark:bg-slate-800 rounded-lg shadow-sm text-indigo-500">
                       <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 animate-spin" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                       </svg>
                    </div>
                    <div className="flex-1 min-w-0">
                       <p className="text-xs text-indigo-400 dark:text-indigo-300 uppercase font-bold tracking-wider mb-0.5">正在分析文件</p>
                       <p className="text-sm text-slate-700 dark:text-slate-200 truncate font-medium">{batchStatus.filename}</p>
                    </div>
                  </div>
               </div>
            )}
            <SkeletonLoader />
          </div>
        )}

        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-6 mb-8 flex items-start gap-4 shadow-sm animate-fade-in-up">
            <div className="flex-shrink-0 text-red-500 dark:text-red-400 bg-red-100 dark:bg-red-900/50 p-2 rounded-full">
              <svg className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
              </svg>
            </div>
            <div>
              <h3 className="text-red-800 dark:text-red-200 font-bold text-lg">发生错误</h3>
              <p className="text-red-700 dark:text-red-300 mt-1">
                {error}
              </p>
            </div>
          </div>
        )}

        {result && !isLoading && (
          <AnalysisDisplay 
            result={result} 
            mediaUrl={mediaUrl}
            mediaType={mediaType}
            highlights={currentHighlights}
            onHighlight={handleSaveHighlight}
          />
        )}
      </main>
    </div>
  );
};

export default App;