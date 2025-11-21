import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { AnalysisResult, UserHighlight } from '../types';
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas";
import WaveSurfer from 'wavesurfer.js';

interface AnalysisDisplayProps {
  result: AnalysisResult;
  mediaUrl?: string | null;
  mediaType?: string | null;
  highlights: Record<string, UserHighlight[]>;
  onHighlight: (fieldId: string, highlight: UserHighlight) => void;
}

const HIGHLIGHT_COLORS = [
  { id: 'yellow', bg: 'bg-yellow-200 dark:bg-yellow-900/40', text: 'text-yellow-900 dark:text-yellow-100', label: '重点' },
  { id: 'green', bg: 'bg-emerald-200 dark:bg-emerald-900/40', text: 'text-emerald-900 dark:text-emerald-100', label: '生词' },
  { id: 'pink', bg: 'bg-pink-200 dark:bg-pink-900/40', text: 'text-pink-900 dark:text-pink-100', label: '疑问' },
  { id: 'blue', bg: 'bg-cyan-200 dark:bg-cyan-900/40', text: 'text-cyan-900 dark:text-cyan-100', label: '句型' },
  { id: 'purple', bg: 'bg-violet-200 dark:bg-violet-900/40', text: 'text-violet-900 dark:text-violet-100', label: '其他' },
];

const EXPORT_COLORS: Record<string, string> = {
  yellow: '#fef08a', // bg-yellow-200
  green: '#a7f3d0',  // bg-emerald-200
  pink: '#fbcfe8',   // bg-pink-200
  blue: '#a5f3fc',   // bg-cyan-200
  purple: '#ddd6fe', // bg-violet-200
};

// Helper to get selection offset relative to a container
const getSelectionOffset = (container: Node, selection: Selection): { start: number; end: number; text: string } | null => {
  if (selection.rangeCount === 0) return null;
  
  const range = selection.getRangeAt(0);
  
  // Ensure selection is fully within container
  if (!container.contains(range.commonAncestorContainer)) return null;

  // Create a range that spans from the beginning of the container to the start of the selection
  const preSelectionRange = range.cloneRange();
  preSelectionRange.selectNodeContents(container);
  preSelectionRange.setEnd(range.startContainer, range.startOffset);
  
  const start = preSelectionRange.toString().length;
  const text = range.toString();
  const end = start + text.length;
  
  return { start, end, text };
};

// Advanced Text Renderer handling AI Markdown (**bold**) and User Highlights
const RichTextRenderer = ({ 
  fieldId, 
  content, 
  userHighlights, 
  onHighlight,
  activeColor
}: { 
  fieldId: string;
  content: string;
  userHighlights: UserHighlight[];
  onHighlight: (fieldId: string, highlight: UserHighlight) => void;
  activeColor: string;
}) => {
  // Parse content once to strip ** and find AI ranges
  const { cleanText, aiRanges } = useMemo(() => {
    let cleanText = "";
    const aiRanges: { start: number, end: number }[] = [];
    const parts = content.split(/(\*\*.*?\*\*)/g);
    
    parts.forEach(part => {
      if (part.startsWith('**') && part.endsWith('**')) {
        const text = part.slice(2, -2);
        aiRanges.push({ start: cleanText.length, end: cleanText.length + text.length });
        cleanText += text;
      } else {
        cleanText += part;
      }
    });
    return { cleanText, aiRanges };
  }, [content]);

  const handleMouseUp = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    const container = e.currentTarget;
    const offset = getSelectionOffset(container, selection);

    if (offset && offset.text.trim().length > 0) {
      onHighlight(fieldId, {
        start: offset.start,
        end: offset.end,
        text: offset.text,
        color: activeColor
      });
      // Clear selection to avoid confusion
      selection.removeAllRanges();
    }
  }, [fieldId, onHighlight, activeColor]);

  // Combine and sort all ranges for rendering
  const segments = useMemo(() => {
    // Create boundaries
    const boundaries = new Set<number>();
    boundaries.add(0);
    boundaries.add(cleanText.length);

    aiRanges.forEach(r => { boundaries.add(r.start); boundaries.add(r.end); });
    userHighlights.forEach(r => { boundaries.add(r.start); boundaries.add(r.end); });

    const sortedBoundaries = Array.from(boundaries).sort((a, b) => a - b);
    const resultSegments: React.ReactNode[] = [];

    for (let i = 0; i < sortedBoundaries.length - 1; i++) {
      const start = sortedBoundaries[i];
      const end = sortedBoundaries[i + 1];
      const textSegment = cleanText.slice(start, end);
      
      if (!textSegment) continue;

      const isAi = aiRanges.some(r => start >= r.start && end <= r.end);
      const userHighlight = userHighlights.find(r => Math.max(start, r.start) < Math.min(end, r.end));

      let className = "";
      if (isAi) className += "font-bold text-indigo-700 dark:text-indigo-400 bg-indigo-50/80 dark:bg-indigo-900/40 px-0.5 rounded box-decoration-clone ";
      
      if (userHighlight) {
         const colorDef = HIGHLIGHT_COLORS.find(c => c.id === userHighlight.color) || HIGHLIGHT_COLORS[0];
         className += `${colorDef.bg} ${colorDef.text} rounded px-0.5 box-decoration-clone `;
      }
      
      if (className) {
         resultSegments.push(<span key={i} className={className.trim()}>{textSegment}</span>);
      } else {
         resultSegments.push(<span key={i}>{textSegment}</span>);
      }
    }
    return resultSegments;
  }, [cleanText, aiRanges, userHighlights]);

  return (
    <span 
      onMouseUp={handleMouseUp} 
      className="cursor-text"
      title="选中文字即可高亮标记"
    >
      {segments}
    </span>
  );
};

// Helper to format text for export with HTML tags for highlights
const formatForExport = (content: string, userHighlights: UserHighlight[] = []) => {
  let cleanText = "";
  const aiRanges: { start: number, end: number }[] = [];
  const parts = content.split(/(\*\*.*?\*\*)/g);
  
  parts.forEach(part => {
    if (part.startsWith('**') && part.endsWith('**')) {
      const text = part.slice(2, -2);
      aiRanges.push({ start: cleanText.length, end: cleanText.length + text.length });
      cleanText += text;
    } else {
      cleanText += part;
    }
  });

  const boundaries = new Set<number>();
  boundaries.add(0);
  boundaries.add(cleanText.length);
  aiRanges.forEach(r => { boundaries.add(r.start); boundaries.add(r.end); });
  userHighlights.forEach(r => { boundaries.add(r.start); boundaries.add(r.end); });

  const sortedBoundaries = Array.from(boundaries).sort((a, b) => a - b);
  let result = "";

  for (let i = 0; i < sortedBoundaries.length - 1; i++) {
    const start = sortedBoundaries[i];
    const end = sortedBoundaries[i + 1];
    const textSegment = cleanText.slice(start, end);
    
    if (!textSegment) continue;

    const isAi = aiRanges.some(r => start >= r.start && end <= r.end);
    const userHighlight = userHighlights.find(r => Math.max(start, r.start) < Math.min(end, r.end));

    let segment = textSegment;

    if (userHighlight) {
        const color = EXPORT_COLORS[userHighlight.color || 'yellow'] || EXPORT_COLORS.yellow;
        segment = `<mark style="background-color: ${color}; color: black; padding: 0 2px; border-radius: 2px;">${segment}</mark>`;
    }

    if (isAi) {
        segment = `**${segment}**`;
    }

    result += segment;
  }

  return result;
};

// Generator function for Markdown export
const generateMarkdown = (result: AnalysisResult, highlights: Record<string, UserHighlight[]>): string => {
  const date = new Date().toLocaleDateString();
  let md = `# LinguaMaster AI Learning Analysis - ${date}\n\n`;
  
  const translationText = formatForExport(result.translation, highlights['translation']);
  md += `## 1. Professional Translation\n\n${translationText}\n\n`;
  
  md += `## 2. Sentence Analysis\n\n`;
  result.sentences.forEach((s, i) => {
    md += `### Sentence ${i + 1}\n`;
    md += `> **Original:** ${s.original}\n>\n`;
    md += `> **Translation:** ${s.translation}\n\n`;
    
    md += `**Grammar Analysis:**\n`;
    md += `- **Type:** ${s.grammar.sentenceType}\n`;
    md += `- **Tense:** ${s.grammar.tense}\n`;
    md += `- **Components:** ${s.grammar.components}\n`;
    
    const analysisText = formatForExport(s.grammar.analysis, highlights[`sentence-${i}-analysis`]);
    md += `- **Details:** ${analysisText}\n\n`;
    
    if (s.vocabulary.length > 0) {
      md += `**Vocabulary:**\n`;
      s.vocabulary.forEach((v, vIdx) => {
        const meaningText = formatForExport(v.meaning, highlights[`sentence-${i}-vocab-${vIdx}-meaning`]);
        md += `- **${v.word}**: ${meaningText}`;
        
        if (v.etymology) {
            const etyText = formatForExport(v.etymology, highlights[`sentence-${i}-vocab-${vIdx}-etymology`]);
            md += ` (📍 ${etyText})`;
        }
        if (v.usage) {
            const usageText = formatForExport(v.usage, highlights[`sentence-${i}-vocab-${vIdx}-usage`]);
            md += ` (💡 ${usageText})`;
        }
        md += `\n`;
      });
    }
    md += `\n---\n\n`;
  });
  
  md += `## 3. Summary\n\n`;
  md += `### Grammar Points\n`;
  result.summary.grammarPoints.forEach((item, i) => {
      const text = formatForExport(item, highlights[`summary-grammar-${i}`]);
      md += `- ${text}\n`;
  });
  
  md += `\n### Vocabulary List\n`;
  result.summary.vocabList.forEach((item, i) => {
      const text = formatForExport(item, highlights[`summary-vocab-${i}`]);
      md += `- ${text}\n`;
  });
  
  md += `\n### Learning Tips\n`;
  result.summary.tips.forEach((item, i) => {
      const text = formatForExport(item, highlights[`summary-tip-${i}`]);
      md += `- ${text}\n`;
  });
  
  return md;
};

// Waveform Player Component
const WaveformPlayer = ({ mediaUrl }: { mediaUrl: string }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurfer = useRef<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;

    const ws = WaveSurfer.create({
      container: containerRef.current,
      waveColor: 'rgba(129, 140, 248, 0.3)', // Indigo-400 with opacity
      progressColor: '#818cf8', // Indigo-500
      cursorColor: '#818cf8',
      barWidth: 3,
      barRadius: 3,
      cursorWidth: 1,
      height: 80,
      barGap: 3,
      url: mediaUrl,
    });
    
    ws.on('ready', () => setIsReady(true));
    ws.on('play', () => setIsPlaying(true));
    ws.on('pause', () => setIsPlaying(false));
    ws.on('finish', () => setIsPlaying(false));
    
    wavesurfer.current = ws;

    return () => {
      ws.destroy();
    };
  }, [mediaUrl]);

  const togglePlay = () => {
    wavesurfer.current?.playPause();
  };

  const handleSpeedChange = (newSpeed: number) => {
    setSpeed(newSpeed);
    wavesurfer.current?.setPlaybackRate(newSpeed);
  };

  return (
    <div className="w-full h-full flex flex-col justify-center p-6 sm:p-8 gap-6">
       {/* Waveform */}
       <div ref={containerRef} className="w-full cursor-pointer" />
       
       {/* Controls */}
       <div className={`flex flex-wrap items-center justify-between gap-4 transition-opacity duration-500 ${isReady ? 'opacity-100' : 'opacity-0'}`}>
          {/* Play/Pause Button */}
          <button 
            onClick={togglePlay} 
            className="flex items-center justify-center w-12 h-12 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-900/50 transition-all hover:scale-105 active:scale-95"
          >
             {isPlaying ? (
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
               </svg>
             ) : (
               <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 translate-x-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
               </svg>
             )}
          </button>

          {/* Speed Controls */}
          <div className="flex gap-1 bg-slate-800/50 dark:bg-slate-700/50 p-1 rounded-lg border border-slate-700/50">
             {[0.5, 1, 1.5, 2].map(rate => (
                <button 
                  key={rate} 
                  onClick={() => handleSpeedChange(rate)}
                  className={`text-xs font-mono font-bold px-3 py-1.5 rounded-md transition-all ${
                    speed === rate 
                      ? 'bg-indigo-600 text-white shadow-sm' 
                      : 'text-slate-400 hover:text-white hover:bg-slate-700'
                  }`}
                >
                  {rate}x
                </button>
             ))}
          </div>
       </div>
       {!isReady && (
          <div className="absolute inset-0 flex items-center justify-center">
             <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
       )}
    </div>
  )
}

const AnalysisDisplay: React.FC<AnalysisDisplayProps> = ({ result, mediaUrl, mediaType, highlights, onHighlight }) => {
  const isVideo = mediaType?.startsWith('video/');
  const isAudio = mediaType?.startsWith('audio/');
  const [isCopied, setIsCopied] = useState(false);
  const [isPdfGenerating, setIsPdfGenerating] = useState(false);
  const [copiedSentenceIndex, setCopiedSentenceIndex] = useState<number | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  
  // Initialize active color from localStorage
  const [activeColor, setActiveColor] = useState(() => {
    if (typeof localStorage !== 'undefined') {
      return localStorage.getItem('linguaMaster_activeToolColor') || 'yellow';
    }
    return 'yellow';
  });

  const handleColorSelect = (colorId: string) => {
    setActiveColor(colorId);
    localStorage.setItem('linguaMaster_activeToolColor', colorId);
  };

  const fullTranscription = result.sentences.map(s => s.original).join(' ');

  const handleCopy = async () => {
    try {
      // Remove markdown syntax for clipboard copy
      const cleanText = result.translation.replace(/\*\*/g, '');
      await navigator.clipboard.writeText(cleanText);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  const handleCopySentence = (text: string, index: number) => {
    try {
        const cleanText = text.replace(/\*\*/g, '');
        navigator.clipboard.writeText(cleanText).then(() => {
            setCopiedSentenceIndex(index);
            setTimeout(() => setCopiedSentenceIndex(null), 2000);
        });
    } catch (err) {
        console.error("Failed to copy sentence:", err);
    }
  };

  const handleExportMarkdown = () => {
    const md = generateMarkdown(result, highlights);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `LinguaMaster-Analysis-${Date.now()}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleGeneratePDF = async () => {
    if (!contentRef.current) return;
    setIsPdfGenerating(true);

    try {
      const canvas = await html2canvas(contentRef.current, {
        scale: 2, // Higher scale for better quality
        useCORS: true,
        logging: false,
        backgroundColor: null, // transparent, let it pick up element bg
        ignoreElements: (element) => {
          // Optional: Ignore video/audio elements if they cause issues or look bad
          return element.tagName === 'VIDEO' || element.tagName === 'AUDIO';
        }
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = pdfWidth;
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;
      
      let heightLeft = imgHeight;
      let position = 0;

      // First page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pdfHeight;

      // Subsequent pages if content is long
      while (heightLeft > 0) {
        position = position - pdfHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pdfHeight;
      }

      pdf.save(`LinguaMaster-Analysis-${Date.now()}.pdf`);
    } catch (error) {
      console.error("PDF generation failed", error);
      alert("生成 PDF 时发生错误，请重试。");
    } finally {
      setIsPdfGenerating(false);
    }
  };

  return (
    <div className="relative pb-12 animate-fade-in-up delay-100">
      
      {/* Sticky Color Picker & Action Toolbar */}
      <div className="sticky top-20 z-30 flex justify-center mb-4 pointer-events-none">
        <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-md rounded-full shadow-lg shadow-slate-200/50 dark:shadow-slate-900/50 border border-slate-200 dark:border-slate-700 px-4 py-2 flex items-center gap-3 pointer-events-auto transform transition-all hover:scale-105">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">高亮笔</span>
          {HIGHLIGHT_COLORS.map(c => (
            <button
              key={c.id}
              onClick={() => handleColorSelect(c.id)}
              className={`w-6 h-6 rounded-full ${c.bg} border-2 transition-all duration-200 ${
                activeColor === c.id 
                  ? 'border-slate-600 dark:border-slate-300 scale-110 shadow-sm' 
                  : 'border-transparent hover:scale-110 hover:shadow-sm'
              }`}
              title={c.label}
            />
          ))}
          
          <div className="w-px h-6 bg-slate-200 dark:bg-slate-700 mx-1"></div>
          
          <button
             onClick={handleExportMarkdown}
             className="text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors p-1 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-700"
             title="导出分析结果 (Markdown)"
           >
             <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
               <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
             </svg>
           </button>

           <button
             onClick={handleGeneratePDF}
             disabled={isPdfGenerating}
             className={`text-slate-400 hover:text-red-600 transition-colors p-1 flex items-center justify-center rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 ${isPdfGenerating ? 'animate-pulse cursor-wait' : ''}`}
             title="生成 PDF"
           >
             {isPdfGenerating ? (
                <svg className="animate-spin h-5 w-5 text-red-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
             ) : (
               <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
               </svg>
             )}
           </button>
        </div>
      </div>

      {/* Content Wrapper for PDF Capture */}
      <div ref={contentRef} className="space-y-6 sm:space-y-10 bg-slate-50 dark:bg-slate-950 p-1 sm:p-4 rounded-2xl transition-colors duration-300">
        
        {/* Media Player & Transcription Section */}
        {(mediaUrl && (isVideo || isAudio)) && (
          <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-100 dark:border-slate-800 overflow-hidden flex flex-col lg:flex-row">
            {/* Player Container */}
            <div className={`w-full lg:w-1/2 bg-slate-900 dark:bg-slate-950 flex items-center justify-center relative ${isVideo ? 'aspect-video lg:aspect-auto lg:h-auto p-0 sm:p-6' : ''} ${isAudio ? 'min-h-[200px]' : ''}`}>
              {isVideo && (
                <video 
                  controls 
                  className="w-full max-h-full object-contain lg:rounded-lg lg:shadow-2xl" 
                  src={mediaUrl} 
                >
                  您的浏览器不支持视频标签。
                </video>
              )}
              {isAudio && (
                <WaveformPlayer mediaUrl={mediaUrl} />
              )}
            </div>
            
            {/* Transcription Container */}
            <div className="w-full lg:w-1/2 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-100 dark:border-slate-800 min-h-[300px] lg:h-auto lg:max-h-[550px]">
              <div className="px-4 py-3 sm:px-5 bg-white dark:bg-slate-900 border-b border-slate-50 dark:border-slate-800 z-10 sticky top-0">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                  英文原文 (Transcript)
                </h4>
              </div>
              <div className="flex-1 p-4 sm:p-5 overflow-y-auto custom-scrollbar bg-white dark:bg-slate-900">
                <p className="text-slate-700 dark:text-slate-300 text-base sm:text-lg leading-relaxed font-serif whitespace-pre-wrap">
                  {fullTranscription}
                </p>
              </div>
            </div>
          </section>
        )}

        {/* Professional Translation Section */}
        <section className="bg-white dark:bg-slate-900 rounded-2xl shadow-md shadow-slate-200/50 dark:shadow-slate-900/50 border border-slate-100 dark:border-slate-800 overflow-hidden relative group transition-colors duration-300">
          <div className="px-4 py-4 sm:px-8 sm:py-6 border-b border-slate-50 dark:border-slate-800 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-gradient-to-r from-white to-slate-50/50 dark:from-slate-900 dark:to-slate-800">
            <h3 className="text-slate-800 dark:text-slate-100 font-extrabold text-lg sm:text-xl flex items-center gap-3">
              <span className="bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 rounded-lg p-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
                </svg>
              </span>
              专业译文
            </h3>
            <div className="flex items-center gap-3 self-end sm:self-auto">
              <div className="text-[10px] font-medium text-slate-400 bg-yellow-50 dark:bg-yellow-900/20 px-2 py-1 rounded-full border border-yellow-100 dark:border-yellow-800 hidden sm:block">
                提示: 选中文字即可高亮
              </div>
              <button 
                onClick={handleCopy}
                className={`flex items-center gap-1.5 text-xs font-bold px-4 py-2 rounded-full transition-all duration-200 ${
                  isCopied 
                    ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/30 ring-1 ring-emerald-200 dark:ring-emerald-800' 
                    : 'text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 hover:text-indigo-600 dark:hover:text-indigo-400 hover:ring-1 hover:ring-indigo-200 dark:hover:ring-indigo-800'
                }`}
              >
                {isCopied ? (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    已复制
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                    复制译文
                  </>
                )}
              </button>
            </div>
          </div>
          <div className="p-5 sm:p-8 md:p-10">
            <p className="text-slate-700 dark:text-slate-300 text-base sm:text-lg md:text-xl leading-loose font-serif-sc text-justify">
              <RichTextRenderer 
                fieldId="translation"
                content={result.translation}
                userHighlights={highlights['translation'] || []}
                onHighlight={onHighlight}
                activeColor={activeColor}
              />
            </p>
          </div>
        </section>

        {/* Sentence Analysis Section */}
        <section className="space-y-6 sm:space-y-8">
          <div className="flex items-center gap-3 pl-2">
            <div className="bg-indigo-600 text-white p-1.5 rounded-lg shadow-lg shadow-indigo-200 dark:shadow-none">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
            </div>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100">逐句精讲</h3>
          </div>

          {result.sentences.map((sentence, idx) => (
            <div key={idx} className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden transition-all duration-300 hover:shadow-lg hover:-translate-y-1 group">
              {/* Sentence Header */}
              <div className="bg-gradient-to-r from-slate-50 to-white dark:from-slate-800 dark:to-slate-900 px-4 py-4 sm:px-6 sm:py-5 border-b border-slate-100 dark:border-slate-800 flex gap-3 sm:gap-5 items-start">
                <div className="flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-indigo-600 text-white flex items-center justify-center font-bold text-xs sm:text-sm shadow-md shadow-indigo-200 dark:shadow-none mt-1">
                  {idx + 1}
                </div>
                <div className="flex-1">
                  <p className="text-base sm:text-lg text-slate-900 dark:text-slate-100 font-semibold font-sans mb-2 leading-relaxed">{sentence.original}</p>
                  <div className="flex items-start justify-between gap-4">
                      <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 font-serif-sc flex-1">{sentence.translation}</p>
                      <button
                        onClick={() => handleCopySentence(sentence.translation, idx)}
                        className="text-slate-300 dark:text-slate-600 hover:text-indigo-500 dark:hover:text-indigo-400 p-1 rounded-full hover:bg-indigo-50 dark:hover:bg-indigo-900/20 transition-all"
                        title="复制这句翻译"
                      >
                        {copiedSentenceIndex === idx ? (
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-emerald-500" viewBox="0 0 20 20" fill="currentColor">
                                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                        ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                        )}
                      </button>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6 lg:p-8 grid grid-cols-1 xl:grid-cols-2 gap-8 xl:gap-12 relative">
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-100 dark:bg-slate-800 hidden xl:block"></div>
                
                {/* Grammar Column */}
                <div className="space-y-5">
                  <h4 className="text-sm font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider flex items-center gap-2 mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" />
                    </svg>
                    语法剖析
                  </h4>
                  
                  <div className="flex flex-wrap gap-2 mb-4">
                    <span className="px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-100 dark:border-indigo-900">
                      {sentence.grammar.sentenceType}
                    </span>
                    <span className="px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs font-semibold border border-blue-100 dark:border-blue-900">
                      {sentence.grammar.tense}
                    </span>
                  </div>

                  <dl className="space-y-4 text-sm">
                    <div className="group/item">
                      <dt className="text-xs font-bold text-slate-400 uppercase mb-1">句子成分</dt>
                      <dd className="text-slate-700 dark:text-slate-300 font-medium">{sentence.grammar.components}</dd>
                    </div>
                    <div className="group/item">
                      <dt className="text-xs font-bold text-slate-400 uppercase mb-1">详细解析</dt>
                      <dd className="text-slate-600 dark:text-slate-400 leading-relaxed bg-slate-50 dark:bg-slate-800 p-3 rounded-lg border border-slate-100 dark:border-slate-700">
                        <RichTextRenderer 
                          fieldId={`sentence-${idx}-analysis`}
                          content={sentence.grammar.analysis}
                          userHighlights={highlights[`sentence-${idx}-analysis`] || []}
                          onHighlight={onHighlight}
                          activeColor={activeColor}
                        />
                      </dd>
                    </div>
                  </dl>
                </div>

                {/* Vocab Column */}
                <div className="space-y-5">
                  <h4 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-2 mb-4">
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                    </svg>
                    核心词汇
                  </h4>
                  <div className="space-y-3">
                    {sentence.vocabulary.map((vocab, vIdx) => (
                      <div key={vIdx} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-2 mb-1.5">
                          <span className="font-bold text-slate-900 dark:text-slate-100 text-lg">{vocab.word}</span>
                          <span className="text-sm text-slate-500 dark:text-slate-400">
                            <RichTextRenderer 
                              fieldId={`sentence-${idx}-vocab-${vIdx}-meaning`}
                              content={vocab.meaning}
                              userHighlights={highlights[`sentence-${idx}-vocab-${vIdx}-meaning`] || []}
                              onHighlight={onHighlight}
                              activeColor={activeColor}
                            />
                          </span>
                        </div>
                        
                        {(vocab.etymology || vocab.usage) && (
                          <div className="space-y-1.5 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                            {vocab.etymology && (
                              <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="text-indigo-400 mt-0.5">📍</span> 
                                <span className="flex-1 leading-snug">
                                    <RichTextRenderer 
                                      fieldId={`sentence-${idx}-vocab-${vIdx}-etymology`}
                                      content={vocab.etymology}
                                      userHighlights={highlights[`sentence-${idx}-vocab-${vIdx}-etymology`] || []}
                                      onHighlight={onHighlight}
                                      activeColor={activeColor}
                                    />
                                </span>
                              </div>
                            )}
                            {vocab.usage && (
                              <div className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <span className="text-amber-400 mt-0.5">💡</span>
                                <span className="flex-1 leading-snug italic">
                                    <RichTextRenderer 
                                      fieldId={`sentence-${idx}-vocab-${vIdx}-usage`}
                                      content={vocab.usage}
                                      userHighlights={highlights[`sentence-${idx}-vocab-${vIdx}-usage`] || []}
                                      onHighlight={onHighlight}
                                      activeColor={activeColor}
                                    />
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                    {sentence.vocabulary.length === 0 && (
                      <div className="text-center py-4 text-slate-400 dark:text-slate-500 text-sm bg-slate-50 dark:bg-slate-800 rounded-lg border border-dashed border-slate-200 dark:border-slate-700">
                        本句词汇较简单，无需重点解析
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </section>

        {/* Summary Section */}
        <section className="bg-slate-900 dark:bg-black rounded-2xl shadow-2xl shadow-slate-400/50 dark:shadow-none overflow-hidden text-white relative">
          <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-indigo-500 rounded-full blur-3xl opacity-20"></div>
          <div className="absolute bottom-0 left-0 -mb-10 -ml-10 w-40 h-40 bg-emerald-500 rounded-full blur-3xl opacity-20"></div>
          
          <div className="px-6 py-5 sm:px-8 sm:py-6 border-b border-slate-800 relative z-10">
            <h3 className="font-bold text-xl flex items-center gap-2">
              <span className="text-2xl">📈</span> 
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-200 to-white">学习总结</span>
            </h3>
          </div>
          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 relative z-10">
            <div className="space-y-4">
              <h4 className="font-bold text-indigo-300 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
                语法重点
              </h4>
              <ul className="space-y-2">
                {result.summary.grammarPoints.map((item, i) => (
                  <li key={i} className="text-sm text-slate-300 flex items-start gap-2">
                    <span className="text-slate-600 mt-1">›</span>
                    <span className="flex-1">
                      <RichTextRenderer 
                          fieldId={`summary-grammar-${i}`}
                          content={item}
                          userHighlights={highlights[`summary-grammar-${i}`] || []}
                          onHighlight={onHighlight}
                          activeColor={activeColor}
                        />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-4">
              <h4 className="font-bold text-emerald-300 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                词汇积累
              </h4>
              <ul className="space-y-2">
                {result.summary.vocabList.map((item, i) => (
                  <li key={i} className="text-sm text-slate-300 flex items-start gap-2">
                    <span className="text-slate-600 mt-1">›</span>
                    <span className="flex-1">
                      <RichTextRenderer 
                          fieldId={`summary-vocab-${i}`}
                          content={item}
                          userHighlights={highlights[`summary-vocab-${i}`] || []}
                          onHighlight={onHighlight}
                          activeColor={activeColor}
                        />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-4 md:col-span-2 lg:col-span-1">
              <h4 className="font-bold text-amber-300 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                学习建议
              </h4>
              <ul className="space-y-2">
                {result.summary.tips.map((item, i) => (
                  <li key={i} className="text-sm text-slate-300 flex items-start gap-2">
                    <span className="text-slate-600 mt-1">›</span>
                    <span className="flex-1">
                      <RichTextRenderer 
                          fieldId={`summary-tip-${i}`}
                          content={item}
                          userHighlights={highlights[`summary-tip-${i}`] || []}
                          onHighlight={onHighlight}
                          activeColor={activeColor}
                        />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AnalysisDisplay;