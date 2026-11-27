import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Code2,
  Copy,
  Send,
  Sparkles,
  User as UserIcon,
  Wand2,
  AlertCircle,
} from 'lucide-react';
import { formatTimeOnly } from '@/lib/format';
import type { PromptRevision, SessionPhase } from '@/types/api';

interface AiAssistantPanelProps {
  revisions: PromptRevision[];
  phase: SessionPhase;
  defaultProvider?: string;
  lastErrorSnippet: string | null;
  sending: boolean;
  disabled: boolean;
  onSendPrompt: (payload: {
    prompt: string;
    provider: string;
    includeLastError: boolean;
  }) => Promise<void>;
  onApplyCode: (code: string) => void;
}

export function AiAssistantPanel({
  revisions,
  phase,
  defaultProvider = 'mock',
  lastErrorSnippet,
  sending,
  disabled,
  onSendPrompt,
  onApplyCode,
}: AiAssistantPanelProps) {
  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState(defaultProvider);
  const [includeLastError, setIncludeLastError] = useState(true);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setProvider(defaultProvider);
  }, [defaultProvider]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [revisions.length, sending]);

  const wordCount = prompt.trim() ? prompt.trim().split(/\s+/).length : 0;

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!prompt.trim() || sending || disabled) return;
    const text = prompt.trim();
    setPrompt('');
    await onSendPrompt({
      prompt: text,
      provider,
      includeLastError: Boolean(lastErrorSnippet && includeLastError),
    });
  };

  const quickChips =
    phase === 'BUG_INJECTED' || phase === 'DEBUGGING'
      ? [
          'Fix the failing boundary condition without changing unrelated logic.',
          'Analyze the failing test output and patch the regression.',
        ]
      : [
          'Implement an optimal O(n) solution handling edge cases cleanly.',
          'Refactor for edge cases: empty input, zero/negative bounds.',
        ];

  const handleCopy = (id: string, code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-white/55 backdrop-blur-xl">
      {/* Assistant Header */}
      <div className="px-3.5 py-2.5 border-b border-white/60 flex items-center justify-between gap-2 bg-white/60">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-indigo-600" />
          <span className="text-xs font-bold text-slate-800">AI Pair Programmer</span>
          <span className="text-[10px] font-mono text-slate-500">({revisions.length} turns)</span>
        </div>
        <select
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          disabled={disabled}
          className="bg-white/80 border border-slate-200 rounded-lg px-2 py-1 text-[11px] font-mono text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-400/40 focus:border-indigo-300"
          title="Select AI provider"
        >
          <option value="mock">mock (sandbox)</option>
          <option value="gemini">gemini</option>
          <option value="openai">openai</option>
        </select>
      </div>

      {/* Chat History */}
      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {revisions.length === 0 ? (
          <div className="text-center py-8 px-4">
            <Sparkles className="w-8 h-8 text-indigo-400 mx-auto mb-2.5" />
            <p className="text-xs font-semibold text-slate-700">Concise prompting scores higher</p>
            <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
              The context optimizer automatically sends diff-based workspace state and sliding history.
              State exact constraints, edge cases, and failing test names to save tokens.
            </p>
          </div>
        ) : (
          revisions.map((rev) => (
            <div key={rev.id} className="space-y-2.5">
              {/* Candidate Turn */}
              <div className="bg-indigo-50/80 border border-indigo-200/80 rounded-2xl p-3 shadow-sm">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700">
                    <UserIcon className="w-3 h-3" />
                    Turn #{rev.revision_number} · {rev.phase}
                  </span>
                  <span className="text-[10px] font-mono text-slate-500">{formatTimeOnly(rev.created_at)}</span>
                </div>
                <p className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">{rev.prompt_text}</p>
              </div>

              {/* AI Turn */}
              <div className="bg-white/80 border border-slate-200/80 rounded-2xl p-3 space-y-2 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
                    <Bot className="w-3 h-3" />
                    {rev.ai_provider}/{rev.ai_model}
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {rev.context_strategy}
                    </span>
                    <span className="text-slate-600">
                      {rev.prompt_tokens + rev.completion_tokens} tok
                    </span>
                    {rev.saved_tokens > 0 && (
                      <span className="text-emerald-600 font-semibold">(-{rev.saved_tokens} saved)</span>
                    )}
                  </div>
                </div>

                {rev.generated_code && (
                  <div className="rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50/90">
                    <div className="px-2.5 py-1.5 bg-slate-100/90 border-b border-slate-200/80 flex items-center justify-between gap-2">
                      <span className="text-[10px] font-mono text-slate-500 flex items-center gap-1">
                        <Code2 className="w-3 h-3 text-indigo-500" />
                        Generated Snippet
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleCopy(rev.id, rev.generated_code)}
                          className="text-[10px] text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 px-1.5 py-0.5 rounded hover:bg-slate-200/70 transition-colors"
                        >
                          {copiedId === rev.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" /> Copy
                            </>
                          )}
                        </button>
                        {!disabled && (
                          <button
                            type="button"
                            onClick={() => onApplyCode(rev.generated_code)}
                            className="text-[10px] font-semibold text-indigo-700 hover:text-white bg-indigo-50 hover:bg-indigo-600 border border-indigo-200 px-2 py-0.5 rounded inline-flex items-center gap-1 transition-colors"
                          >
                            <Wand2 className="w-3 h-3" />
                            Apply to Editor
                          </button>
                        )}
                      </div>
                    </div>
                    <pre className="p-2.5 text-[11px] font-mono text-slate-800 overflow-x-auto max-h-48">
                      {rev.generated_code}
                    </pre>
                  </div>
                )}

                {rev.ai_response_text && !rev.generated_code && (
                  <p className="text-xs text-slate-700 whitespace-pre-wrap">{rev.ai_response_text}</p>
                )}

                {rev.efficiency_hints && rev.efficiency_hints.length > 0 && (
                  <div className="pt-1.5 border-t border-slate-200/70 space-y-0.5">
                    {rev.efficiency_hints.map((h, i) => (
                      <div key={i} className="text-[10px] text-indigo-600">
                        • {h}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="bg-white/80 border border-slate-200 rounded-xl p-3 text-xs text-slate-500 animate-pulse">
            Optimizing context & generating response...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Prompt Composer */}
      <form onSubmit={handleSubmit} className="p-3 border-t border-white/60 bg-white/60 space-y-2">
        {!disabled && (
          <div className="flex flex-wrap gap-1.5">
            {quickChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setPrompt(chip)}
                className="text-[10px] text-slate-600 hover:text-indigo-700 bg-white/80 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 rounded-full px-2.5 py-0.5 truncate max-w-full transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>
        )}

        {lastErrorSnippet && !disabled && (
          <label className="flex items-center gap-2 text-[11px] text-amber-800 cursor-pointer select-none bg-amber-50/90 border border-amber-200 rounded-lg px-2.5 py-1">
            <input
              type="checkbox"
              checked={includeLastError}
              onChange={(e) => setIncludeLastError(e.target.checked)}
              className="rounded border-slate-300 bg-white text-indigo-600 focus:ring-indigo-500"
            />
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
            <span className="truncate">Attach latest test error to context</span>
          </label>
        )}

        <textarea
          rows={3}
          value={prompt}
          disabled={disabled || sending}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
              e.preventDefault();
              handleSubmit();
            }
          }}
          placeholder={
            disabled
              ? 'Session is read-only.'
              : 'Describe requirements, constraints, or failing test to fix... (Ctrl+Enter)'
          }
          className="input resize-none text-xs leading-relaxed"
        />

        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-[10px] font-mono ${
              wordCount > 180 ? 'text-amber-600 font-semibold' : 'text-slate-500'
            }`}
          >
            {wordCount} words {wordCount > 180 ? '(consider concise bullets)' : ''}
          </span>
          <button
            type="submit"
            disabled={!prompt.trim() || sending || disabled}
            className="btn-primary text-xs py-1.5 px-3.5 flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            {sending ? 'Sending...' : 'Send Prompt'}
          </button>
        </div>
      </form>
    </div>
  );
}
