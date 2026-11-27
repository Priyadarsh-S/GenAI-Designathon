import { AlertTriangle, Coins, Cpu, Lightbulb, Radio, Zap } from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrencyUsd, formatNumber } from '@/lib/format';
import type { TokenMeter } from '@/types/api';

interface TokenMeterPanelProps {
  meter: TokenMeter;
  wsConnected: boolean;
  compressionSuggestion?: string | null;
}

export function TokenMeterPanel({ meter, wsConnected, compressionSuggestion }: TokenMeterPanelProps) {
  const barColor =
    meter.warning_level === 'exceeded'
      ? 'bg-red-500'
      : meter.warning_level === 'critical'
        ? 'bg-orange-500'
        : meter.warning_level === 'warning'
          ? 'bg-amber-500'
          : 'bg-indigo-500';

  const statusBadge =
    meter.warning_level === 'exceeded'
      ? 'badge-red'
      : meter.warning_level === 'critical'
        ? 'badge-red'
        : meter.warning_level === 'warning'
          ? 'badge-yellow'
          : 'badge-green';

  return (
    <div className="border-b border-white/60 bg-white/65 backdrop-blur-xl p-3.5 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="w-4 h-4 text-indigo-600" />
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Live Token Meter
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className={`${statusBadge} capitalize text-[10px]`}>{meter.warning_level}</span>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-mono px-1.5 py-0.5 rounded-md border ${
              wsConnected
                ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                : 'text-slate-500 bg-slate-100/80 border-slate-200'
            }`}
            title={wsConnected ? 'WebSocket telemetry connected' : 'Using HTTP sync'}
          >
            <Radio className="w-2.5 h-2.5" />
            {wsConnected ? 'LIVE' : 'SYNC'}
          </span>
        </div>
      </div>

      {/* Progress Bar */}
      <div>
        <div className="flex items-baseline justify-between text-xs mb-1">
          <span className="text-slate-800 font-bold tabular-nums">
            {formatNumber(meter.tokens_used)}{' '}
            <span className="text-slate-500 font-normal">/ {formatNumber(meter.token_budget)}</span>
          </span>
          <span className="font-mono text-[11px] font-semibold text-indigo-600 tabular-nums">
            {meter.usage_pct.toFixed(1)}%
          </span>
        </div>
        <div className="w-full h-2 bg-slate-200/80 rounded-full overflow-hidden">
          <div
            className={`h-full ${barColor} rounded-full transition-all duration-300`}
            style={{ width: `${Math.min(100, meter.usage_pct)}%` }}
          />
        </div>
      </div>

      {/* Warning Message */}
      {meter.warning_message && (
        <div className="flex items-start gap-2 px-2.5 py-2 rounded-xl bg-amber-50/90 border border-amber-200 text-[11px] text-amber-800">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600" />
          <span>{meter.warning_message}</span>
        </div>
      )}

      {/* 3 Compact KPIs */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-emerald-50/60 border border-emerald-100 rounded-xl px-2.5 py-1.5 hover:shadow-sm transition-shadow">
          <div className="text-[10px] text-slate-500 flex items-center gap-1">
            <Zap className="w-2.5 h-2.5 text-emerald-600" />
            Saved
          </div>
          <div className="text-xs font-bold text-emerald-700 tabular-nums">
            {formatNumber(meter.tokens_saved)}
          </div>
        </div>
        <div className="bg-indigo-50/60 border border-indigo-100 rounded-xl px-2.5 py-1.5 hover:shadow-sm transition-shadow">
          <div className="text-[10px] text-slate-500">Remaining</div>
          <div className="text-xs font-bold text-slate-800 tabular-nums">
            {formatNumber(meter.tokens_remaining)}
          </div>
        </div>
        <div className="bg-amber-50/60 border border-amber-100 rounded-xl px-2.5 py-1.5 hover:shadow-sm transition-shadow">
          <div className="text-[10px] text-slate-500 flex items-center gap-1">
            <Coins className="w-2.5 h-2.5 text-amber-600" />
            Cost
          </div>
          <div className="text-xs font-bold text-slate-800 tabular-nums">
            {formatCurrencyUsd(meter.estimated_cost_usd)}
          </div>
        </div>
      </div>

      {/* Mini Trend Chart */}
      {meter.trend.length > 0 && (
        <div className="h-20 w-full bg-white/70 border border-slate-200/70 rounded-xl p-1.5">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={meter.trend} margin={{ top: 4, right: 4, left: -26, bottom: 0 }}>
              <defs>
                <linearGradient id="tokenCumGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="tokenSavedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="revision_number" tick={{ fontSize: 9, fill: '#64748b' }} tickLine={false} />
              <YAxis tick={{ fontSize: 9, fill: '#64748b' }} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#e2e8f0',
                  borderRadius: '10px',
                  fontSize: '11px',
                  boxShadow: '0 8px 24px rgba(99, 102, 241, 0.12)',
                }}
              />
              <Area
                type="monotone"
                dataKey="cumulative_tokens"
                name="Cumulative Used"
                stroke="#6366f1"
                fill="url(#tokenCumGrad)"
                strokeWidth={1.5}
              />
              <Area
                type="monotone"
                dataKey="tokens_saved"
                name="Saved"
                stroke="#10b981"
                fill="url(#tokenSavedGrad)"
                strokeWidth={1.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Actionable Hints */}
      {(compressionSuggestion || meter.actionable_hints.length > 0) && (
        <div className="bg-indigo-50/60 border border-indigo-200/60 rounded-xl p-2.5 space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700">
            <Lightbulb className="w-3 h-3" />
            Optimizer Guidance
          </div>
          {compressionSuggestion && (
            <p className="text-[11px] text-amber-700 leading-snug">{compressionSuggestion}</p>
          )}
          {meter.actionable_hints.slice(0, 2).map((hint, idx) => (
            <p key={idx} className="text-[11px] text-slate-600 leading-snug">
              • {hint}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
