import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ArrowRight, Sparkles, X } from 'lucide-react';

interface TourStep {
  target: string;
  title: string;
  body: string;
}

const ALL_STEPS: TourStep[] = [
  {
    target: 'open-pdf',
    title: 'Abre tus PDF',
    body: 'Toca aquí o arrastra archivos para sumarlos a tu lista sin conexión.',
  },
  {
    target: 'doc-card',
    title: 'Lectura cómoda',
    body: 'Toca un documento para leerlo en modo fluido ampliable o vista original.',
  },
  {
    target: 'doc-actions',
    title: 'Organiza en un toque',
    body: 'Fija arriba con la chincheta, consulta la carpeta o elimina con confirmación.',
  },
  {
    target: 'header-tools',
    title: 'Todo a mano',
    body: 'Busca por nombre, cambia entre Oscuro, Claro o Claro-Beige y abre opciones.',
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface OnboardingBubblesProps {
  onComplete: () => void;
}

function findVisibleTarget(targetName: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(`[data-tour="${targetName}"]`);
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export const OnboardingBubbles: React.FC<OnboardingBubblesProps> = ({ onComplete }) => {
  const [steps, setSteps] = useState<TourStep[]>([]);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [ready, setReady] = useState(false);

  const measureCurrentStep = useCallback((activeSteps: TourStep[], index: number) => {
    const step = activeSteps[index];
    if (!step) return;
    const el = findVisibleTarget(step.target);
    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }, []);

  useEffect(() => {
    const available = ALL_STEPS.filter((step) => findVisibleTarget(step.target) !== null);
    if (available.length === 0) {
      onComplete();
      return;
    }
    setSteps(available);
    setStepIndex(0);
    setReady(true);
  }, [onComplete]);

  useLayoutEffect(() => {
    if (!ready || steps.length === 0) return;
    const step = steps[stepIndex];
    const el = step ? findVisibleTarget(step.target) : null;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.top < 72 || rect.bottom > window.innerHeight - 90) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }

    const update = () => measureCurrentStep(steps, stepIndex);
    update();
    const timer = window.setTimeout(update, 260);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [ready, steps, stepIndex, measureCurrentStep]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onComplete();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onComplete]);

  if (!ready || steps.length === 0) return null;

  const currentStep = steps[stepIndex];
  const isLast = stepIndex === steps.length - 1;

  // Compute responsive bubble placement and speech pointer offset
  const vw = typeof window !== 'undefined' ? window.innerWidth : 390;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;
  const bubbleWidth = Math.min(296, vw - 32);

  let bubbleLeft = (vw - bubbleWidth) / 2;
  let bubbleTop = vh / 2 - 80;
  let placeAbove = false;
  let arrowLeft = bubbleWidth / 2;

  if (targetRect) {
    const targetCenterX = targetRect.left + targetRect.width / 2;
    bubbleLeft = Math.max(16, Math.min(vw - bubbleWidth - 16, targetCenterX - bubbleWidth / 2));
    arrowLeft = Math.max(22, Math.min(bubbleWidth - 22, targetCenterX - bubbleLeft));

    const spaceBelow = vh - (targetRect.top + targetRect.height);
    const spaceAbove = targetRect.top;

    if (spaceBelow < 185 && spaceAbove > spaceBelow) {
      placeAbove = true;
      bubbleTop = Math.max(16, targetRect.top - 16);
    } else {
      placeAbove = false;
      bubbleTop = Math.min(vh - 180, targetRect.top + targetRect.height + 16);
    }
  }

  const handleNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setStepIndex((i) => i + 1);
    }
  };

  return (
    <div className="no-print fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Primeros pasos">
      {/* Subtle spotlight cutout or soft backdrop */}
      {targetRect ? (
        <>
          <div
            onClick={onComplete}
            className="fixed inset-0"
            aria-hidden="true"
          />
          <div
            aria-hidden="true"
            className="folio-spotlight-ring pointer-events-none fixed rounded-2xl border-2 border-[#60A5FA] transition-all duration-300 dark:border-[#60A5FA] peach:border-[#9A5533]"
            style={{
              top: `${Math.max(4, targetRect.top - 5)}px`,
              left: `${Math.max(4, targetRect.left - 5)}px`,
              width: `${targetRect.width + 10}px`,
              height: `${targetRect.height + 10}px`,
              boxShadow: '0 0 0 9999px rgba(10, 14, 20, 0.48)',
            }}
          />
        </>
      ) : (
        <div
          onClick={onComplete}
          className="fixed inset-0 bg-black/45 backdrop-blur-[1.5px]"
          aria-hidden="true"
        />
      )}

      {/* Floating animated speech bubble */}
      <div
        key={currentStep.target}
        className="folio-bubble-in fixed z-10"
        style={{
          width: `${bubbleWidth}px`,
          left: `${bubbleLeft}px`,
          top: `${bubbleTop}px`,
          transform: placeAbove ? 'translateY(-100%)' : 'none',
        }}
      >
        <div className="folio-bubble-float relative rounded-2xl border border-[#14181F]/10 bg-white/96 p-4 text-[#14181F] shadow-2xl backdrop-blur-md dark:border-[#60A5FA]/25 dark:bg-[#151A22]/96 dark:text-[#E8ECF2] peach:border-[#9A5533]/22 peach:bg-[#FDF4EA]/98 peach:text-[#2E2018]">
          {/* Speech bubble tail pointing to highlighted element */}
          {targetRect && (
            <span
              aria-hidden="true"
              className={`absolute h-3 w-3 -translate-x-1/2 rotate-45 bg-white dark:bg-[#151A22] peach:bg-[#FDF4EA] ${
                placeAbove
                  ? '-bottom-[7px] border-b border-r border-[#14181F]/10 dark:border-[#60A5FA]/25 peach:border-[#9A5533]/22'
                  : '-top-[7px] border-l border-t border-[#14181F]/10 dark:border-[#60A5FA]/25 peach:border-[#9A5533]/22'
              }`}
              style={{ left: `${arrowLeft}px` }}
            />
          )}

          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#1D4ED8]/10 text-[#1D4ED8] dark:bg-[#60A5FA]/15 dark:text-[#60A5FA] peach:bg-[#9A5533]/15 peach:text-[#9A5533]">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              <h3 className="text-sm font-semibold tracking-tight">{currentStep.title}</h3>
            </div>
            <button
              type="button"
              onClick={onComplete}
              aria-label="Cerrar guía"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#5A6475] transition-colors hover:bg-[#ECEFF4] dark:text-[#939FAE] dark:hover:bg-[#1D2430] peach:text-[#705545] peach:hover:bg-[#ECD8C5]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#5A6475] dark:text-[#939FAE] peach:text-[#705545]">
            {currentStep.body}
          </p>

          <div className="mt-3.5 flex items-center justify-between gap-3">
            {/* Minimalist step dots */}
            <div className="flex items-center gap-1.5" aria-label={`Paso ${stepIndex + 1} de ${steps.length}`}>
              {steps.map((s, idx) => (
                <span
                  key={s.target}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    idx === stepIndex
                      ? 'w-4 bg-[#1D4ED8] dark:bg-[#60A5FA] peach:bg-[#9A5533]'
                      : 'w-1.5 bg-[#14181F]/15 dark:bg-[#E8ECF2]/20 peach:bg-[#7A4E33]/25'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {!isLast && (
                <button
                  type="button"
                  onClick={onComplete}
                  className="min-h-[34px] rounded-lg px-2.5 text-xs font-medium text-[#5A6475] transition-colors hover:bg-[#ECEFF4] dark:text-[#939FAE] dark:hover:bg-[#1D2430] peach:text-[#705545] peach:hover:bg-[#ECD8C5]"
                >
                  Omitir
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white transition-opacity hover:opacity-95 dark:bg-[#60A5FA] dark:text-[#0E1116] peach:bg-[#9A5533] peach:text-[#FDF4EA]"
              >
                <span>{isLast ? 'Empezar' : 'Siguiente'}</span>
                {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
