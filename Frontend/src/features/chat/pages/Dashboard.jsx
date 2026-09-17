import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BrainCircuit,
  Sun,
  Moon,
  Plus,
  MessageSquare,
  Sparkles,
  Paperclip,
  Globe,
  Compass,
  Code,
  PanelLeftClose,
  PanelLeft,
  Command,
  Cpu,
  User,
  ArrowUpRight,
  ShieldCheck,
  Mic,
  MicOff,
  ArrowUp,
  Square,
  X,
  Bot,
  Trash2,
  ExternalLink,
} from 'lucide-react';
import { useChat } from '../hooks/useChat';
import { useAuth } from '../../auth/hook/useAuth';
import { uploadFile } from '../service/chat.api';

// Helper to render inline markdown links
const renderTextWithLinks = (text) => {
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(
      <a
        key={match.index}
        href={match[2]}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 font-medium underline text-emerald-400 hover:text-emerald-300 transition-colors"
      >
        <span>{match[1]}</span>
        <ExternalLink className="w-3 h-3 inline shrink-0" />
      </a>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : text;
};

const renderInlineMarkdown = (text) => {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean);
  return tokens.map((token, index) => {
    if (token.startsWith('`') && token.endsWith('`')) {
      return <code key={index} className="rounded-md bg-emerald-950/60 px-1.5 py-0.5 font-mono text-[0.9em] text-emerald-300">{token.slice(1, -1)}</code>;
    }
    if (token.startsWith('**') && token.endsWith('**')) {
      return <strong key={index} className="font-semibold text-emerald-200">{token.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={index}>{renderTextWithLinks(token)}</React.Fragment>;
  });
};

const renderMarkdownBlocks = (text) => {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let list = [];
  const flushList = () => {
    if (!list.length) return;
    blocks.push(<ul key={`list-${blocks.length}`} className="my-2 list-disc space-y-1 pl-5 marker:text-emerald-400">{list.map((item, index) => <li key={index}>{renderInlineMarkdown(item)}</li>)}</ul>);
    list = [];
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushList();
      return;
    }
    const listMatch = trimmed.match(/^[-*]\s+(.+)/);
    if (listMatch) {
      list.push(listMatch[1]);
      return;
    }
    flushList();
    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)/);
    blocks.push(
      headingMatch
        ? <h3 key={`heading-${index}`} className="mt-4 mb-1 text-base font-bold tracking-tight text-emerald-300">{renderInlineMarkdown(headingMatch[1])}</h3>
        : <p key={`line-${index}`} className="min-h-[1.25rem]">{renderInlineMarkdown(trimmed)}</p>
    );
  });
  flushList();
  return blocks;
};

// Code Block & Markdown Formatting Component
const FormattedMessage = ({ content, isDarkMode }) => {
  if (!content) return null;

  const codeBlockRegex = /```([a-zA-Z]*)\n([\s\S]*?)```/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', value: content.slice(lastIndex, match.index) });
    }
    parts.push({ type: 'code', lang: match[1] || 'code', value: match[2].trim() });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return (
    <div className="space-y-2 text-sm leading-relaxed font-sans">
      {parts.map((part, i) => {
        if (part.type === 'code') {
          return (
            <div
              key={i}
              className={`my-3 rounded-xl border overflow-hidden font-mono text-xs ${
                isDarkMode
                  ? 'bg-[#020503] border-emerald-900/60'
                  : 'bg-slate-900 border-slate-800 text-slate-100'
              }`}
            >
              <div className="bg-[#08120a] px-3.5 py-1.5 text-[10px] text-emerald-400 font-bold border-b border-emerald-900/40 uppercase tracking-wider flex justify-between items-center">
                <span>{part.lang}</span>
              </div>
              <pre className="p-4 overflow-x-auto text-emerald-300 leading-relaxed">
                <code>{part.value}</code>
              </pre>
            </div>
          );
        }

        return (
          <div key={i}>{renderMarkdownBlocks(part.value)}</div>
        );
      })}
    </div>
  );
};

// Modern Capsule Input Bar Component
const ChatInput = ({ onSend, isStreaming = false, isDarkMode = true }) => {
  const [input, setInput] = useState('');
  const [webSearch, setWebSearch] = useState(true);
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const textareaRef = useRef(null);

  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState('');
  const recognitionRef = useRef(null);
  const baseTextRef = useRef('');

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [input]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  const toggleListening = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError('Voice input is not supported in this browser (Chrome, Edge, or Safari recommended).');
      setTimeout(() => setSpeechError(''), 4000);
      return;
    }

    if (isListening) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      setIsListening(false);
      return;
    }

    try {
      setSpeechError('');
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        baseTextRef.current = input;
      };

      recognition.onresult = (event) => {
        let interimTranscript = '';
        let finalTranscript = '';

        for (let i = 0; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            finalTranscript += transcript;
          } else {
            interimTranscript += transcript;
          }
        }

        const currentSpeech = (finalTranscript || interimTranscript).trim();
        if (currentSpeech) {
          const base = baseTextRef.current.trim();
          setInput(base ? `${base} ${currentSpeech}` : currentSpeech);
        }
      };

      recognition.onerror = (event) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setSpeechError('Microphone access denied. Please allow microphone permissions in your browser.');
        } else if (event.error !== 'no-speech') {
          setSpeechError(`Voice input error: ${event.error}`);
        }
        setIsListening(false);
        setTimeout(() => setSpeechError(''), 4000);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      console.error('Failed to start speech recognition:', err);
      setSpeechError('Microphone could not be started.');
      setIsListening(false);
      setTimeout(() => setSpeechError(''), 4000);
    }
  };

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleFileSelection = async (e) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const selected = Array.from(e.target.files);
    setUploading(true);

    for (const file of selected) {
      try {
        const response = await uploadFile(file);
        if (response?.file) {
          setAttachments((prev) => [...prev, response.file]);
        }
      } catch (err) {
        console.warn('S3 upload fallback:', err.message);
        setAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            size: file.size,
            fileType: file.type,
            url: '',
          },
        ]);
      }
    }
    setUploading(false);
  };

  const handleSubmit = () => {
    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
    }
    if (!input.trim() && attachments.length === 0) return;
    onSend?.({ text: input, webSearch, attachments });
    setInput('');
    setAttachments([]);
    if (textareaRef.current) textareaRef.current.style.height = 'auto';
  };

  return (
    <div onMouseMove={handleMouseMove} className="relative w-full max-w-3xl mx-auto group">
      <div className="pointer-events-none absolute -inset-0.5 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-xl bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-emerald-400/20" />

      <div
        className={`relative rounded-[1.75rem] p-3 border backdrop-blur-2xl shadow-2xl transition-all duration-300 ${
          isDarkMode
            ? 'bg-[#060c08]/90 border-emerald-900/60 shadow-black/80 group-hover:border-emerald-500/50'
            : 'bg-white/90 border-slate-200/80 shadow-slate-200/60 group-hover:border-emerald-400/50'
        }`}
      >
        <div
          className="pointer-events-none absolute -inset-px rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
          style={{
            background: `radial-gradient(350px circle at ${mousePos.x}px ${mousePos.y}px, rgba(16, 185, 129, 0.12), transparent 80%)`,
          }}
        />

        <AnimatePresence>
          {(attachments.length > 0 || uploading) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="flex flex-wrap gap-2 px-2 pb-2"
            >
              {attachments.map((file, idx) => (
                <div
                  key={idx}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border ${
                    isDarkMode
                      ? 'bg-emerald-950/50 border-emerald-800/40 text-emerald-300'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  <Paperclip className="w-3 h-3" />
                  <span className="max-w-[120px] truncate">{file.name}</span>
                  <button
                    type="button"
                    onClick={() => setAttachments(attachments.filter((_, i) => i !== idx))}
                    className="hover:text-red-400 transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {uploading && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-emerald-950/30 border border-emerald-800/30 text-emerald-400 animate-pulse">
                  <Paperclip className="w-3 h-3 animate-spin" />
                  <span>Uploading to AWS S3...</span>
                </div>
              )}
            </motion.div>
          )}

          {isListening && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="px-2 pb-2"
            >
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border ${
                  isDarkMode
                    ? 'bg-red-950/40 border-red-900/60 text-red-300'
                    : 'bg-red-50 border-red-200 text-red-700'
                }`}
              >
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                </span>
                <span>Listening... Speak clearly into your microphone</span>
                <button
                  type="button"
                  onClick={toggleListening}
                  className="ml-auto underline hover:opacity-80 cursor-pointer text-[11px]"
                >
                  Done
                </button>
              </div>
            </motion.div>
          )}

          {speechError && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="px-2 pb-2"
            >
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium border ${
                  isDarkMode
                    ? 'bg-amber-950/40 border-amber-900/60 text-amber-300'
                    : 'bg-amber-50 border-amber-200 text-amber-700'
                }`}
              >
                <span>⚠️ {speechError}</span>
                <button
                  type="button"
                  onClick={() => setSpeechError('')}
                  className="ml-auto hover:opacity-75 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="px-2 pt-1 pb-2">
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Ask Marfex AI anything, or type '/' for commands..."
            aria-label="Message Marfex AI"
            className={`w-full bg-transparent resize-none text-[15px] leading-6 focus:outline-none placeholder-slate-500 max-h-40 ${
              isDarkMode ? 'text-slate-100' : 'text-slate-900'
            }`}
          />
        </div>

        <div
          className={`flex items-center justify-between pt-2 border-t px-1 ${
            isDarkMode ? 'border-emerald-900/30' : 'border-slate-100'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setWebSearch(!webSearch)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                webSearch
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-400'
                  : isDarkMode
                  ? 'text-slate-400 hover:text-slate-200 hover:bg-emerald-950/30'
                  : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
              }`}
            >
              <Globe className={`w-3.5 h-3.5 ${webSearch ? 'text-emerald-400 animate-pulse' : ''}`} />
              <span className="hidden sm:inline">Search</span>
            </button>

            <label
              className={`p-2 rounded-xl transition-colors cursor-pointer ${
                isDarkMode
                  ? 'text-slate-400 hover:text-emerald-400 hover:bg-emerald-950/30'
                  : 'text-slate-500 hover:text-emerald-600 hover:bg-slate-100'
              }`}
            >
              <Paperclip className="w-4 h-4" />
              <input
                type="file"
                multiple
                className="hidden"
                onChange={handleFileSelection}
              />
            </label>

            <button
              type="button"
              onClick={toggleListening}
              title={isListening ? 'Stop listening' : 'Voice input (Click to speak)'}
              aria-label={isListening ? 'Stop voice input' : 'Voice input'}
              className={`p-2 rounded-xl transition-all cursor-pointer relative ${
                isListening
                  ? 'bg-red-500/20 text-red-400 border border-red-500/40 shadow-sm shadow-red-500/20'
                  : isDarkMode
                  ? 'text-slate-400 hover:text-emerald-400 hover:bg-emerald-950/30'
                  : 'text-slate-500 hover:text-emerald-600 hover:bg-slate-100'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-4 h-4 text-red-400 animate-pulse" />
                  <span className="absolute -top-1 -right-1 flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                  </span>
                </>
              ) : (
                <Mic className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-md border ${
                isDarkMode
                  ? 'border-emerald-900/50 text-slate-500 bg-emerald-950/20'
                  : 'border-slate-200 text-slate-400 bg-slate-50'
              }`}
            >
              <Command className="w-3 h-3" /> K
            </span>

            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleSubmit}
              disabled={!input.trim() && attachments.length === 0 && !isStreaming}
              aria-label="Send Message"
              className={`p-2.5 rounded-xl font-bold transition-all shadow-md flex items-center justify-center cursor-pointer ${
                isStreaming
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                  : input.trim() || attachments.length > 0
                  ? 'bg-gradient-to-r from-emerald-500 to-teal-400 text-black shadow-emerald-500/25'
                  : isDarkMode
                  ? 'bg-emerald-950/30 text-slate-600 border border-emerald-900/30 cursor-not-allowed'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
              }`}
            >
              {isStreaming ? (
                <Square className="w-4 h-4 fill-current" />
              ) : (
                <ArrowUp className="w-4 h-4 stroke-[3]" />
              )}
            </motion.button>
          </div>
        </div>
      </div>
    </div>
  );
};

// Main Dashboard Component
const Dashboard = () => {
  const user = useSelector((state) => state.auth?.user);
  const {
    chats,
    currentChatId,
    loading,
    initializeSocketConnection,
    initSocket,
    fetchChats,
    selectChat,
    sendMessageHandler,
    newChatHandler,
    deleteChatHandler,
    deleteChat,
  } = useChat();
  const { logoutHandler } = useAuth();

  const [isDarkMode, setIsDarkMode] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const scrollContainerRef = useRef(null);

  useEffect(() => {
    initializeSocketConnection?.();
    initSocket?.();
    fetchChats?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeChat = useMemo(() => {
    return chats[currentChatId] || Object.values(chats).find((c) => c._id === currentChatId);
  }, [chats, currentChatId]);

  const activeMessages = useMemo(() => {
    return activeChat?.messages || [];
  }, [activeChat]);

  const lastMessageContent = activeMessages[activeMessages.length - 1]?.content;

  // Scoped Auto Scroll to follow live streaming tokens smoothly
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
  }, [activeMessages.length, lastMessageContent, loading]);

  const quickPrompts = [
    { title: 'Deep Code Audit', desc: 'Scan repository for performance & security gaps', icon: Code },
    { title: 'Architecture Review', desc: 'Evaluate system design & microservices', icon: Cpu },
    { title: 'Market Research', desc: 'Synthesize competitor AI frameworks', icon: Compass },
  ];

  const handleSendPrompt = (data) => {
    const textToSend = typeof data === 'string' ? data : data?.text;
    const webSearch = typeof data === 'object' ? Boolean(data?.webSearch) : false;
    const attachments = typeof data === 'object' ? data?.attachments || [] : [];
    if (!textToSend && attachments.length === 0) return;
    sendMessageHandler({ message: textToSend, chatId: currentChatId, webSearch, attachments });
  };

  const handleDeleteSession = async (e, chatId) => {
    e.stopPropagation();
    if (deleteChatHandler) {
      await deleteChatHandler(chatId);
    } else if (deleteChat) {
      await deleteChat(chatId);
    }
  };

  const chatsList = Object.values(chats);

  return (
    <div
      className={`h-screen w-screen flex font-sans relative overflow-hidden transition-colors duration-500 selection:bg-emerald-500 selection:text-black ${
        isDarkMode ? 'bg-[#030604] text-slate-100' : 'bg-[#f4f7f5] text-slate-900'
      }`}
    >
      {/* Background Glows */}
      <motion.div
        animate={{ scale: [1, 1.2, 1], opacity: isDarkMode ? [0.25, 0.45, 0.25] : [0.15, 0.25, 0.15] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute top-[5%] left-[20%] w-[600px] h-[600px] bg-emerald-500/20 rounded-full blur-[150px] pointer-events-none z-0"
      />
      <motion.div
        animate={{ scale: [1.2, 1, 1.2], opacity: isDarkMode ? [0.2, 0.35, 0.2] : [0.1, 0.2, 0.1] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
        className="absolute bottom-[5%] right-[20%] w-[650px] h-[650px] bg-teal-400/20 rounded-full blur-[170px] pointer-events-none z-0"
      />

      {/* Grid Pattern */}
      <div
        className={`absolute inset-0 bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none z-0 ${
          isDarkMode
            ? 'bg-[linear-gradient(to_right,#065f4620_1px,transparent_1px),linear-gradient(to_bottom,#065f4620_1px,transparent_1px)]'
            : 'bg-[linear-gradient(to_right,#065f4610_1px,transparent_1px),linear-gradient(to_bottom,#065f4610_1px,transparent_1px)]'
        }`}
      />

      {/* Left Sidebar */}
      <motion.aside
        animate={{ width: sidebarOpen ? 260 : 72 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className={`relative z-20 flex flex-col justify-between backdrop-blur-2xl border-r transition-colors duration-300 ${
          isDarkMode
            ? 'bg-[#060b08]/80 border-emerald-900/40'
            : 'bg-white/80 border-slate-200'
        }`}
      >
        <div className="p-4 flex flex-col gap-5 overflow-hidden h-full">
          {/* Brand Header */}
          <div className="flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3 overflow-hidden">
              <motion.div
                whileHover={{ rotate: 8, scale: 1.05 }}
                className="flex shrink-0 items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-emerald-400 p-[1px] shadow-lg shadow-emerald-500/20 cursor-pointer"
              >
                <div className={`w-full h-full rounded-[11px] flex items-center justify-center ${isDarkMode ? 'bg-[#060c08]' : 'bg-white'}`}>
                  <BrainCircuit className="w-5 h-5 text-emerald-400" />
                </div>
              </motion.div>
              {sidebarOpen && (
                <motion.h1
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="font-extrabold text-lg tracking-tight whitespace-nowrap"
                >
                  Marfex <span className="text-emerald-400">AI</span>
                </motion.h1>
              )}
            </div>
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              type="button"
              aria-label="Toggle Sidebar"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isDarkMode ? 'text-slate-400 hover:text-white hover:bg-emerald-950/40' : 'text-slate-600 hover:text-black hover:bg-slate-100'
              }`}
            >
              {sidebarOpen ? <PanelLeftClose className="w-5 h-5" /> : <PanelLeft className="w-5 h-5" />}
            </button>
          </div>

          {/* New Session Button */}
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={newChatHandler}
            type="button"
            className="w-full shrink-0 py-2.5 px-3 bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 text-black font-semibold rounded-xl shadow-md shadow-emerald-500/15 flex items-center justify-center gap-2 group transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0 stroke-[2.5]" />
            {sidebarOpen && <span className="text-sm font-bold whitespace-nowrap">New Session</span>}
          </motion.button>

          {/* Dynamic Session History */}
          <div className="flex-1 overflow-y-auto pr-1 space-y-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-emerald-900/40 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-track]:bg-transparent">
            {sidebarOpen && chatsList.length > 0 && (
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-2 px-2">Recent Sessions</p>
            )}
            {chatsList.map((chat) => {
              const isActive = chat._id === currentChatId;
              return (
                <div
                  key={chat._id || chat.title}
                  onClick={() => selectChat(chat._id)}
                  className={`group relative flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium cursor-pointer transition-all ${
                    isActive
                      ? isDarkMode
                        ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : isDarkMode
                      ? 'text-slate-400 hover:text-slate-200 hover:bg-emerald-950/20'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate pr-2">
                    <MessageSquare className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-slate-500'}`} />
                    {sidebarOpen && <span className="truncate text-left">{chat.title || 'Untitled Chat'}</span>}
                  </div>

                  {sidebarOpen && (
                    <button
                      type="button"
                      onClick={(e) => handleDeleteSession(e, chat._id)}
                      title="Delete Session"
                      className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* User Profile Card */}
        <div className={`p-3 border-t shrink-0 flex items-center justify-between ${isDarkMode ? 'border-emerald-900/40' : 'border-slate-200'}`}>
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-black font-bold text-sm shrink-0 shadow-sm">
              {user?.username ? user.username.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
            </div>
            {sidebarOpen && (
              <div className="flex flex-col truncate">
                <span className="text-xs font-semibold truncate">{user?.username || 'User'}</span>
                <span className="text-[10px] text-emerald-400 font-medium flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" /> Pro Tier
                </span>
              </div>
            )}
          </div>
        </div>
      </motion.aside>

      {/* Main Content Workspace */}
      <main className="flex-1 flex flex-col relative z-10 h-screen overflow-hidden">
        {/* Top Header */}
        <header className={`h-16 shrink-0 px-6 flex items-center justify-between border-b backdrop-blur-xl ${
          isDarkMode ? 'border-emerald-900/30 bg-[#030604]/60' : 'border-slate-200 bg-white/60'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
              isDarkMode ? 'bg-emerald-950/40 border-emerald-800/40 text-emerald-300' : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}>
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Marfex Ultra 4.5</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <motion.button
              whileTap={{ scale: 0.92 }}
              onClick={() => setIsDarkMode(!isDarkMode)}
              type="button"
              aria-label="Toggle Theme"
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                isDarkMode
                  ? 'bg-[#060b08] border-emerald-900/50 text-emerald-400 hover:bg-emerald-950/40'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 shadow-sm'
              }`}
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </motion.button>
            <button
              type="button"
              onClick={async () => {
                try {
                  await logoutHandler();
                  window.location.href = '/login';
                } catch (e) {
                  console.error(e);
                }
              }}
              aria-label="Log out"
              className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-all duration-200 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 ${
                isDarkMode
                  ? 'bg-[#060b08] border-emerald-900/60 text-slate-200 hover:bg-red-950/40 hover:border-red-500/60 hover:text-red-300 focus-visible:ring-offset-[#030604]'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-red-50 hover:border-red-300 hover:text-red-700 shadow-sm focus-visible:ring-offset-[#f4f7f5]'
              }`}
            >
              Logout
            </button>
          </div>
        </header>

        {/* Content Workspace: Message Feed OR Welcome Screen */}
        <div
          ref={scrollContainerRef}
          className="flex-1 overflow-y-auto p-4 md:p-8 flex flex-col max-w-4xl mx-auto w-full [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-emerald-900/40 [&::-webkit-scrollbar-thumb]:rounded-full"
        >
          {activeMessages.length > 0 ? (
            /* Message Feed Mode */
            <div className="space-y-6 flex-1 pb-4">
              {activeMessages.map((msg, index) => {
                const isUser = msg.role === 'user';
                return (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isUser
                          ? 'bg-gradient-to-tr from-emerald-500 to-teal-400 text-black font-bold text-xs'
                          : isDarkMode
                          ? 'bg-emerald-950/80 border border-emerald-800/50 text-emerald-400'
                          : 'bg-emerald-100 text-emerald-700'
                      }`}
                    >
                      {isUser ? user?.username?.charAt(0).toUpperCase() || 'U' : <Bot className="w-4 h-4" />}
                    </div>

                    <div
                      className={`max-w-[min(88%,52rem)] rounded-2xl p-4 text-[15px] leading-7 border shadow-sm ${
                        isUser
                          ? isDarkMode
                            ? 'bg-emerald-950/40 border-emerald-800/50 text-slate-100'
                            : 'bg-emerald-50 border-emerald-200 text-slate-900'
                          : isDarkMode
                          ? 'bg-[#060c08]/80 border-emerald-900/40 text-slate-200 backdrop-blur-xl'
                          : 'bg-white border-slate-200 text-slate-800 shadow-sm'
                      }`}
                    >
                      {isUser ? (
                        <div>
                          {msg.attachments && msg.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 mb-2">
                              {msg.attachments.map((att, aIdx) => (
                                <div
                                  key={aIdx}
                                  className="flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-medium bg-emerald-900/50 border border-emerald-700/60 text-emerald-200"
                                >
                                  <Paperclip className="w-3 h-3" />
                                  <span className="max-w-[140px] truncate">{att.name}</span>
                                </div>
                              ))}
                            </div>
                          )}
                          <p className="whitespace-pre-wrap">{msg.content}</p>
                        </div>
                      ) : (
                        <div>
                          <FormattedMessage content={msg.content} isDarkMode={isDarkMode} />
                          {msg.sources && msg.sources.length > 0 && (
                            <div className="mt-3 pt-3 border-t border-emerald-900/30">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400 mb-2">
                                <Globe className="w-3.5 h-3.5 animate-pulse" />
                                <span>Verified Real-Time Sources ({msg.sources.length})</span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {msg.sources.map((src, sIdx) => (
                                  <a
                                    key={sIdx}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-start gap-2 p-2 rounded-xl border border-emerald-900/40 bg-[#060c08]/60 hover:bg-emerald-950/40 hover:border-emerald-500/40 transition-all text-xs group"
                                  >
                                    <div className="p-1 rounded-md bg-emerald-500/10 text-emerald-400 mt-0.5 shrink-0">
                                      <Globe className="w-3 h-3" />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <div className="font-semibold text-slate-200 truncate group-hover:text-emerald-300 flex items-center gap-1">
                                        <span className="truncate">{src.title || "Web Source"}</span>
                                        <ExternalLink className="w-2.5 h-2.5 shrink-0 opacity-60 group-hover:opacity-100" />
                                      </div>
                                      {src.snippet && (
                                        <p className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{src.snippet}</p>
                                      )}
                                    </div>
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {/* Thinking Indicator */}
              {loading && (!activeMessages.length || activeMessages[activeMessages.length - 1]?.role === 'user') && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex items-center gap-3"
                >
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                      isDarkMode ? 'bg-emerald-950/80 border border-emerald-800/50 text-emerald-400' : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    <Bot className="w-4 h-4 animate-spin" />
                  </div>
                  <div
                    className={`rounded-2xl px-4 py-3 text-xs font-semibold flex items-center gap-2 border ${
                      isDarkMode ? 'bg-[#060c08]/80 border-emerald-900/40 text-emerald-400' : 'bg-white border-slate-200 text-emerald-700'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 animate-pulse text-emerald-400" />
                    <span>Marfex AI is analyzing & fetching 2026 live web data...</span>
                  </div>
                </motion.div>
              )}
            </div>
          ) : (
            /* Welcome Screen Mode */
            <div className="flex-1 flex flex-col items-center justify-center my-auto">
              <motion.div
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="text-center mb-8 space-y-3"
              >
                <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">
                  Where to, <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-emerald-500 bg-clip-text text-transparent">{user?.username || 'Creator'}</span>?
                </h2>
                <p className={`text-sm max-w-md mx-auto ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  Select a quick intelligence framework or drop your query into the ambient dock below.
                </p>
              </motion.div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full mb-8">
                {quickPrompts.map((item, idx) => (
                  <motion.div
                    key={idx}
                    whileHover={{ y: -4, scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => handleSendPrompt(item.title)}
                    className={`group p-4 rounded-2xl border backdrop-blur-xl cursor-pointer transition-all relative overflow-hidden ${
                      isDarkMode
                        ? 'bg-[#060b08]/70 border-emerald-900/40 hover:border-emerald-500/50 hover:bg-emerald-950/20'
                        : 'bg-white/80 border-slate-200 hover:border-emerald-400 hover:shadow-lg hover:shadow-emerald-500/5'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className={`p-2 rounded-xl ${isDarkMode ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-100 text-emerald-700'}`}>
                        <item.icon className="w-4 h-4" />
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 transition-colors" />
                    </div>
                    <h3 className="font-bold text-sm mb-1">{item.title}</h3>
                    <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>{item.desc}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Floating Input Dock */}
        <div className="p-4 md:p-6 shrink-0 w-full max-w-3xl mx-auto relative z-20">
          <ChatInput
            onSend={handleSendPrompt}
            isStreaming={loading}
            isDarkMode={isDarkMode}
          />
        </div>
      </main>
    </div>
  );
};

export default Dashboard;