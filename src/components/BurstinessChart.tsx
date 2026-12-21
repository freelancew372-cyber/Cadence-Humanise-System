import { useState } from 'react';
import { SentenceMetric } from '../types';

interface BurstinessChartProps {
  primary: SentenceMetric[];
  comparison?: SentenceMetric[];
  primaryLabel?: string;
  comparisonLabel?: string;
  height?: number;
}

export function BurstinessChart({
  primary,
  comparison,
  primaryLabel = 'Current',
  comparisonLabel = 'Original',
  height = 148,
}: BurstinessChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const count = Math.max(primary.length, comparison?.length || 0);
  if (count === 0) {
    return (
      <div className="flex h-[120px] items-center justify-center text-sm text-[#6B7280] dark:text-[#94A3B8]">
        Add text to visualize sentence-length rhythm.
      </div>
    );
  }

  const allLengths = [
    ...primary.map((s) => s.wordCount),
    ...(comparison ? comparison.map((s) => s.wordCount) : []),
  ];
  const maxWords = Math.max(18, ...allLengths);

  const svgWidth = 640;
  const padTop = 14;
  const padBottom = 24;
  const padLeft = 28;
  const padRight = 10;
  const innerW = svgWidth - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const slotW = innerW / Math.max(1, count);
  const barW = comparison
    ? Math.max(4, Math.min(18, slotW * 0.36))
    : Math.max(5, Math.min(28, slotW * 0.62));

  const avgPrimary =
    primary.length > 0
      ? primary.reduce((a, b) => a + b.wordCount, 0) / primary.length
      : 0;
  const avgY = padTop + innerH - (avgPrimary / maxWords) * innerH;

  const hoveredSentence = hoveredIdx !== null ? primary[hoveredIdx] : null;
  const hoveredComp = hoveredIdx !== null && comparison ? comparison[hoveredIdx] : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B7280] dark:text-[#94A3B8]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-[#1D4ED8] dark:bg-[#3B82F6]" />
            <span>{primaryLabel}</span>
          </span>
          {comparison && comparison.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-[2px] bg-[#CBD5E1] dark:bg-[#334155]" />
              <span>{comparisonLabel}</span>
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0 w-3 border-t border-dashed border-[#94A3B8]" />
            <span>Avg {avgPrimary.toFixed(1)}w</span>
          </span>
        </div>
        <span className="font-mono-tabular">
          {hoveredSentence
            ? `S${hoveredIdx! + 1}: ${hoveredSentence.wordCount} words${
                hoveredComp ? ` (was ${hoveredComp.wordCount}w)` : ''
              }`
            : `${count} sentence${count === 1 ? '' : 's'} · words per line`}
        </span>
      </div>

      <div className="relative w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${height}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label="Sentence length rhythm bar chart"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Horizontal guides */}
          {[0, 0.5, 1].map((ratio) => {
            const y = padTop + innerH - ratio * innerH;
            const labelVal = Math.round(maxWords * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  className="stroke-[#E4E7EC] dark:stroke-[#1E2430]"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#94A3B8] text-[10px]"
                  style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {/* Average line */}
          {avgPrimary > 0 && (
            <line
              x1={padLeft}
              y1={avgY}
              x2={svgWidth - padRight}
              y2={avgY}
              className="stroke-[#64748B] dark:stroke-[#64748B]"
              strokeDasharray="4 4"
              strokeWidth={1}
            />
          )}

          {/* Bars */}
          {Array.from({ length: count }).map((_, idx) => {
            const p = primary[idx];
            const c = comparison?.[idx];
            const centerX = padLeft + idx * slotW + slotW / 2;
            const isHovered = hoveredIdx === idx;

            const pH = p ? Math.max(3, (p.wordCount / maxWords) * innerH) : 0;
            const cH = c ? Math.max(3, (c.wordCount / maxWords) * innerH) : 0;

            return (
              <g
                key={idx}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIdx(idx)}
              >
                <rect
                  x={padLeft + idx * slotW}
                  y={padTop}
                  width={slotW}
                  height={innerH + padBottom}
                  fill="transparent"
                />
                {c && (
                  <rect
                    x={centerX - barW - 1}
                    y={padTop + innerH - cH}
                    width={barW}
                    height={cH}
                    rx={2}
                    className={`transition-opacity ${
                      isHovered
                        ? 'fill-[#94A3B8] dark:fill-[#475569]'
                        : 'fill-[#CBD5E1] dark:fill-[#334155]'
                    }`}
                  />
                )}
                {p && (
                  <rect
                    x={comparison ? centerX + 1 : centerX - barW / 2}
                    y={padTop + innerH - pH}
                    width={barW}
                    height={pH}
                    rx={2}
                    className={`transition-opacity ${
                      isHovered
                        ? 'fill-[#1E40AF] dark:fill-[#60A5FA]'
                        : p.riskLabel === 'high'
                          ? 'fill-[#DC2626] dark:fill-[#EF4444]'
                          : 'fill-[#1D4ED8] dark:fill-[#3B82F6]'
                    }`}
                  />
                )}
                {(count <= 18 || idx % Math.ceil(count / 12) === 0 || idx === count - 1) && (
                  <text
                    x={centerX}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-[#94A3B8] text-[9.5px]"
                    style={{ fontFamily: 'IBM Plex Mono, monospace' }}
                  >
                    {idx + 1}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {hoveredSentence && (
        <p className="truncate border-t border-[#F1F5F9] pt-2 text-xs text-[#4B5563] dark:border-[#1E2430] dark:text-[#CBD5E1]">
          <span className="font-mono-tabular font-medium text-[#111827] dark:text-white">
            S{hoveredIdx! + 1}:
          </span>{' '}
          {hoveredSentence.text}
        </p>
      )}
    </div>
  );
}
