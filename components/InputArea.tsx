import React, { useState, useRef, useEffect } from 'react';
import { TranslationStyle, AiModel } from '../types';

interface InputAreaProps {
  onAnalyze: (text: string | null, files: File[], style: TranslationStyle, context: string, model: AiModel) => void;
  isLoading: boolean;
  selectedModel: AiModel;
  onModelChange: (model: AiModel) => void;
}

const PRESET_CONTEXTS = [
  { label: "IT/技术 (IT & Tech)", value: "IT/计算机技术 (Technical/IT)" },
  { label: "医疗 (Medical)", value: "医疗/医学 (Medical)" },
  { label: "法律 (Legal)", value: "法律/合同 (Legal)" },
  { label: "财经 (Finance)", value: "金融/财经 (Finance)" },
  { label: "学术 (Academic)", value: "学术/科研 (Academic)" },
  { label: "商务 (Business)", value: "商务/职场 (Business)" },
  { label: "旅游 (Travel)", value: "旅游/日常 (Travel)" },
  { label: "少儿 (Kids)", value: "少儿/教育 (Kids)" },
  { label: "文学 (Literary)", value: "文学/小说 (Literary)" }
];

const MODEL_OPTIONS = [
  { label: "Gemini 2.5 Flash (标准/快速)", value: AiModel.GEMINI_2_5_FLASH },
  { label: "Gemini 3 Pro (深度/推理)", value: AiModel.GEMINI_3_PRO },
  { label: "Gemini 2.0 Flash (经典/稳定)", value: AiModel.GEMINI_2_0_FLASH },
  { label: "Gemini Flash Lite (极速/省流)", value: AiModel.GEMINI_FLASH_LITE },
];

const InputArea: React.FC<InputAreaProps> = ({ onAnalyze, isLoading, selectedModel, onModelChange }) => {
  const [text, setText] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<TranslationStyle>(TranslationStyle.AUTO);
  const [context, setContext] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load saved context on mount
  useEffect(() => {
    const savedContext = localStorage.getItem('linguaMaster_context');
    if (savedContext) {
      setContext(savedContext);
    }
  }, []);

  // Save context on change
  useEffect(() => {
    localStorage.setItem('linguaMaster_context', context);
  }, [context]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    if (e.target.files && e.target.files.length > 0) {
      const newFiles = Array.from(e.target.files);
      setSelectedFiles(prev => [...prev, ...newFiles]);
      setText('');
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles(prev => {
      const newFiles = prev.filter((_, i) => i !== index);
      if (newFiles.length === 0 && fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      return newFiles;
    });
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    if (e.target.value.length > 0) {
      setSelectedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    setUploadError(null);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFiles = Array.from(e.dataTransfer.files);
      const validFiles = droppedFiles.filter(file => 
        file.type.startsWith('audio/') || 
        file.type.startsWith('video/') || 
        file.type === 'text/plain' ||
        file.name.endsWith('.txt')
      );

      if (validFiles.length < droppedFiles.length) {
        setUploadError("部分文件格式不支持。已过滤，仅保留音视频和 TXT 文件。");
      }

      if (validFiles.length > 0) {
        setSelectedFiles(prev => [...prev, ...validFiles]);
        setText('');
      }
    }
  };

  const handleSubmit = () => {
    if (!text && selectedFiles.length === 0) return;
    onAnalyze(text || null, selectedFiles, selectedStyle, context, selectedModel);
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-xl shadow-slate-200/60 dark:shadow-slate-900/50 p-1 mb-6 sm:mb-10 border border-slate-100 dark:border-slate-700 transition-all duration-300">
      <div className="p-4 sm:p-6 md:p-8">
        {/* Title & Model Selector */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <h2 className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2.5">
            <span className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 p-1.5 rounded-lg">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
              </svg>
            </span>
            输入学习内容
          </h2>
          
          <div className="w-full sm:w-auto">
             <div className="relative">
                <select
                  value={selectedModel}
                  onChange={(e) => onModelChange(e.target.value as AiModel)}
                  className="appearance-none w-full sm:w-48 bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-300 text-xs font-medium rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 block pl-3 pr-8 py-1.5 cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors shadow-sm"
                >
                  {MODEL_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                  <svg className="fill-current h-3 w-3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                </div>
             </div>
          </div>
        </div>

        {/* Configuration Panel */}
        <div className="bg-slate-50/80 dark:bg-slate-900/50 rounded-xl p-5 border border-slate-100 dark:border-slate-700 mb-6 grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Context Input Section */}
          <div className="md:col-span-8 flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1">
                翻译语境 / 领域 (Context)
                <span className="text-slate-300 dark:text-slate-600" title="指定语境可获得更精准的专业术语翻译">ⓘ</span>
              </label>
            </div>
            
            <div className="flex gap-2">
              <div className="relative flex-1">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                </div>
                <input
                  type="text"
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  placeholder="例如：心血管医疗报告..."
                  className="w-full pl-9 pr-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-sm rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors placeholder-slate-400 shadow-sm"
                />
              </div>
              
              {/* Preset Dropdown */}
              <div className="relative w-1/3 min-w-[120px]">
                 <select
                    onChange={(e) => {
                      if (e.target.value) setContext(e.target.value);
                    }}
                    value=""
                    className="appearance-none w-full h-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-600 dark:text-slate-300 text-xs sm:text-sm rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 block pl-3 pr-8 cursor-pointer hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors font-medium shadow-sm"
                  >
                    <option value="" disabled>选择预设...</option>
                    {PRESET_CONTEXTS.map((tag) => (
                      <option key={tag.label} value={tag.value}>
                        {tag.label}
                      </option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                  </div>
              </div>
            </div>
          </div>

          {/* Style Select Section */}
          <div className="md:col-span-4 flex flex-col gap-2">
             <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">翻译风格 (Style)</label>
             <div className="relative h-full">
                <select
                  value={selectedStyle}
                  onChange={(e) => setSelectedStyle(e.target.value as TranslationStyle)}
                  className="appearance-none w-full h-[42px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 text-sm rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 block px-3 cursor-pointer hover:border-indigo-300 transition-colors font-medium shadow-sm"
                >
                  {Object.values(TranslationStyle).map((style) => (
                    <option key={style} value={style}>
                      {style}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 top-0">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                </div>
             </div>
          </div>
        </div>

        {/* Main Input (Drop Zone) */}
        <div 
          className={`relative mb-4 group transition-all duration-200 ${isDragging ? 'scale-[1.02]' : ''}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className={`absolute inset-0 z-10 bg-indigo-50/90 dark:bg-indigo-900/80 border-2 border-dashed border-indigo-500 rounded-xl flex flex-col items-center justify-center transition-opacity duration-200 pointer-events-none ${isDragging ? 'opacity-100' : 'opacity-0'}`}>
             <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12 text-indigo-600 dark:text-indigo-400 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
             </svg>
             <p className="text-lg font-bold text-indigo-700 dark:text-indigo-300">释放文件以添加</p>
             <p className="text-sm text-indigo-500 dark:text-indigo-400">支持音视频及 TXT</p>
          </div>

          <textarea
            value={text}
            onChange={handleTextChange}
            disabled={selectedFiles.length > 0 || isLoading}
            placeholder={selectedFiles.length > 0 ? "已选择文件模式。如需输入文本，请先移除所有文件。" : "在此粘贴英文文本（支持长文本），或拖入音视频文件..."}
            className={`w-full min-h-[200px] sm:min-h-[180px] p-4 sm:p-5 text-base border rounded-xl bg-slate-50 dark:bg-slate-900 focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-800 transition-all duration-200 placeholder-slate-400 dark:placeholder-slate-500 resize-y ${
              isDragging ? 'border-indigo-500' : 'border-slate-200 dark:border-slate-700'
            } ${
              selectedFiles.length > 0 ? 'text-slate-400 cursor-not-allowed' : 'text-slate-800 dark:text-slate-200'
            }`}
          />
        </div>
          
        {/* Error Message */}
        {uploadError && (
          <div className="mb-4 px-4 py-2 bg-red-50 dark:bg-red-900/20 border border-red-100 dark:border-red-800/50 rounded-lg flex items-center gap-2 animate-fade-in-up">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
            <span className="text-sm text-red-600 dark:text-red-300 font-medium">{uploadError}</span>
          </div>
        )}

        {/* Floating Action Bar - Now below input */}
        <div className="flex items-center justify-between mb-6">
            <div className="flex flex-wrap items-center gap-2 w-full">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="audio/*,video/*,.txt"
                className="hidden"
                multiple
                disabled={!!text || isLoading}
              />
              
              {selectedFiles.length > 0 ? (
                <div className="flex flex-wrap gap-2 w-full">
                  {selectedFiles.map((file, idx) => (
                    <div key={`${file.name}-${idx}`} className="flex items-center gap-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-600 pl-3 pr-2 py-1.5 rounded-lg shadow-sm animate-fade-in-up">
                       <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase flex-shrink-0">
                        {idx + 1}
                       </span>
                       <span className="text-sm text-slate-700 dark:text-slate-300 truncate max-w-[100px] sm:max-w-[150px]" title={file.name}>{file.name}</span>
                       <button 
                         onClick={() => removeFile(idx)}
                         className="ml-1 p-1 hover:bg-red-50 dark:hover:bg-red-900/30 text-slate-400 hover:text-red-500 rounded-md transition-colors flex-shrink-0"
                       >
                         <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                           <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L10 8.586 5.707 4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                         </svg>
                       </button>
                    </div>
                  ))}
                  <button 
                    onClick={() => fileInputRef.current?.click()} 
                    className="flex items-center justify-center w-8 h-8 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 text-slate-400 hover:text-indigo-600 hover:border-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-colors bg-white dark:bg-slate-800"
                    title="添加更多文件"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 3a1 1 0 011 1v5h5a1 1 0 110 2h-5v5a1 1 0 11-2 0v-5H4a1 1 0 110-2h5V4a1 1 0 011-1z" clipRule="evenodd" />
                    </svg>
                  </button>
                </div>
              ) : (
                <label 
                  className={`flex items-center justify-center w-full sm:w-auto gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer border border-dashed ${
                    text 
                      ? 'opacity-50 cursor-not-allowed text-slate-400 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900' 
                      : 'text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-600 hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 bg-white dark:bg-slate-800'
                  }`}
                  onClick={(e) => { if(text) e.preventDefault(); else fileInputRef.current?.click(); }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                  </svg>
                  <span className="inline whitespace-nowrap">批量上传 (音视频/文档)</span>
                </label>
              )}
            </div>
        </div>

        {/* Submit Action */}
        <div className="flex justify-end">
          <button
            onClick={handleSubmit}
            disabled={isLoading || (!text && selectedFiles.length === 0)}
            className={`w-full sm:w-auto group relative inline-flex items-center justify-center px-8 py-3.5 sm:py-3 text-lg sm:text-base font-semibold text-white transition-all duration-200 rounded-xl shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-600 active:scale-95 ${
              isLoading 
                ? 'bg-gradient-to-r from-indigo-400 to-violet-400 cursor-wait shadow-none' 
                : (!text && selectedFiles.length === 0)
                    ? 'bg-slate-300 dark:bg-slate-700 shadow-none cursor-not-allowed'
                    : 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 hover:shadow-indigo-200/50 hover:-translate-y-0.5'
            }`}
          >
            {isLoading ? (
              <>
                <svg className="animate-spin -ml-1 mr-2 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                正在分析...
              </>
            ) : (
              <>
                <span>{selectedFiles.length > 1 ? `批量分析 (${selectedFiles.length})` : '开始深度学习'}</span>
                <svg xmlns="http://www.w3.org/2000/svg" className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default InputArea;