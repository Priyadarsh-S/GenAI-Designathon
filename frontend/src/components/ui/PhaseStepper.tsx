import { CheckCircle2, Bug, Code2, Send, AlertTriangle } from 'lucide-react';
import type { SessionPhase } from '@/types/api';

interface PhaseStepperProps {
  phase: SessionPhase;
}

const STEPS = [
  { id: 'CODING', label: '1. Build Solution', icon: Code2 },
  { id: 'DEBUGGING', label: '2. Debug Regression', icon: Bug },
  { id: 'SUBMITTED', label: '3. Scored', icon: Send },
];

export function PhaseStepper({ phase }: PhaseStepperProps) {
  if (phase === 'EXPIRED') {
    return (
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50/90 border border-red-200 text-red-700 text-xs font-semibold shadow-sm">
        <AlertTriangle className="w-3.5 h-3.5" />
        Session Expired
      </div>
    );
  }

  const activeIdx =
    phase === 'CODING'
      ? 0
      : phase === 'BUG_INJECTED' || phase === 'DEBUGGING'
        ? 1
        : phase === 'SUBMITTED'
          ? 2
          : 0;

  return (
    <div className="hidden lg:flex items-center gap-1.5 bg-white/70 backdrop-blur-md border border-slate-200/80 rounded-full px-2.5 py-1 shadow-sm">
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
        const isDone = idx < activeIdx || (phase === 'SUBMITTED' && idx === 2);
        const isActive = idx === activeIdx && phase !== 'SUBMITTED';
        const isBugAlert = idx === 1 && phase === 'BUG_INJECTED';

        return (
          <div key={step.id} className="flex items-center gap-1.5">
            {idx > 0 && <div className={`w-4 h-px ${isDone || isActive ? 'bg-indigo-300' : 'bg-slate-200'}`} />}
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-0.5 rounded-full transition-all duration-200 ${
                isBugAlert
                  ? 'bg-red-50 text-red-700 border border-red-200 animate-pulse'
                  : isDone
                    ? 'text-emerald-700 bg-emerald-50 border border-emerald-200/70'
                    : isActive
                      ? 'text-indigo-700 bg-indigo-50 border border-indigo-200'
                      : 'text-slate-500'
              }`}
            >
              {isDone ? <CheckCircle2 className="w-3 h-3" /> : <Icon className="w-3 h-3" />}
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
