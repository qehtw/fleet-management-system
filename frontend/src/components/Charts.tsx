import { ReactNode, useEffect, useRef, useState } from 'react';
import { ReportChart, ValueType } from '../api/types';
import { fmtMoney, fmtNumber } from '../utils/format';

export const SERIES_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const GRID = '#e9edf3';
const AXIS_TEXT = '#64748b';

export type Formatter = (v: number) => string;

export const formatterFor = (type?: ValueType | 'km'): Formatter => {
  if (type === 'money') return fmtMoney;
  if (type === 'percent') return (v) => `${fmtNumber(v)}%`;
  if (type === 'km') return (v) => `${fmtNumber(v)} км`;
  return fmtNumber;
};

function compact(v: number): string {
  const a = Math.abs(v);
  if (a >= 1_000_000) return `${+(v / 1_000_000).toFixed(1)}M`;
  if (a >= 10_000) return `${Math.round(v / 1000)}K`;
  return fmtNumber(Math.round(v * 10) / 10);
}

function niceMax(max: number): number {
  if (max <= 0) return 1;
  const pow = 10 ** Math.floor(Math.log10(max));
  const step = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 5, 10].find((s) => s * pow * 4 >= max) ?? 10;
  return step * pow * 4;
}

interface Tip {
  x: number;
  y: number;
  title: string;
  rows: { color: string; name: string; value: string }[];
}

function Tooltip({ tip }: { tip: Tip | null }) {
  if (!tip) return null;
  return (
    <div className="chart-tooltip" style={{ left: `${tip.x}%`, top: tip.y }}>
      <div className="chart-tooltip-title">{tip.title}</div>
      {tip.rows.map((r) => (
        <div key={r.name} className="chart-tooltip-row">
          <i style={{ background: r.color }} />
          <span>{r.name}</span>
          <b>{r.value}</b>
        </div>
      ))}
    </div>
  );
}

function Legend({ items }: { items: { name: string; color: string }[] }) {
  if (items.length < 2) return null;
  return (
    <div className="chart-legend">
      {items.map((i) => (
        <span key={i.name}>
          <i className="swatch" style={{ background: i.color }} />
          {i.name}
        </span>
      ))}
    </div>
  );
}

interface XYProps {
  labels: string[];
  series: { name: string; data: number[] }[];
  format?: Formatter;
  height?: number;
}

const PAD = { top: 12, right: 12, left: 52 };

function useWidth(fallback = 640) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.round(entry.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}

function axisLayout(labels: string[], width: number) {
  const innerW = width - PAD.left - PAD.right;
  const band = innerW / Math.max(1, labels.length);
  const longest = Math.max(1, ...labels.map((l) => Math.min(l.length, 12)));
  const rotate = longest * 6.5 > band - 6;
  const every = rotate ? Math.max(1, Math.ceil(12 / band)) : Math.max(1, Math.ceil((longest * 6.5 + 8) / band));
  return { innerW, band, rotate, every, bottom: rotate ? 20 + longest * 4.6 : 30 };
}

function Frame({ max, height, width, labels, children, onLeave }: { max: number; height: number; width: number; labels: string[]; children: ReactNode; onLeave: () => void }) {
  const { band, rotate, every, bottom } = axisLayout(labels, width);
  const innerH = height - PAD.top - bottom;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} onMouseLeave={onLeave} role="img">
      {ticks.map((t) => {
        const y = PAD.top + innerH - (t / max) * innerH;
        return (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} stroke={GRID} strokeWidth={1} />
            <text x={PAD.left - 8} y={y + 4} textAnchor="end" fontSize={11} fill={AXIS_TEXT}>
              {compact(t)}
            </text>
          </g>
        );
      })}
      {labels.map((l, i) => {
        if (i % every !== 0) return null;
        const x = PAD.left + band * i + band / 2;
        const y = height - bottom + 16;
        return (
          <text
            key={`${l}-${i}`}
            x={x}
            y={y}
            textAnchor={rotate ? 'end' : 'middle'}
            transform={rotate ? `rotate(-35 ${x} ${y})` : undefined}
            fontSize={11}
            fill={AXIS_TEXT}
          >
            {l.length > 12 ? `${l.slice(0, 11)}…` : l}
          </text>
        );
      })}
      {children}
    </svg>
  );
}

export function BarChart({ labels, series, format = fmtNumber, height = 260 }: XYProps) {
  const [tip, setTip] = useState<Tip | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const { ref, width: W } = useWidth();
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.data)));
  const { band, bottom } = axisLayout(labels, W);
  const innerH = height - PAD.top - bottom;
  const groupW = Math.min(band * 0.7, 24 * series.length + 2 * (series.length - 1));
  const barW = (groupW - 2 * (series.length - 1)) / series.length;
  const r = Math.min(4, barW / 2);
  const colors = series.map((_, i) => SERIES_COLORS[i % SERIES_COLORS.length]);

  return (
    <div className="chart" ref={ref}>
      <Frame max={max} height={height} width={W} labels={labels} onLeave={() => (setTip(null), setActive(null))}>
        {labels.map((label, i) => {
          const x0 = PAD.left + band * i + (band - groupW) / 2;
          return (
            <g
              key={`${label}-${i}`}
              onMouseEnter={() => {
                setActive(i);
                setTip({
                  x: ((PAD.left + band * i + band / 2) / W) * 100,
                  y: PAD.top,
                  title: label,
                  rows: series.map((s, k) => ({ color: colors[k], name: s.name, value: format(s.data[i] ?? 0) })),
                });
              }}
            >
              <rect x={PAD.left + band * i} y={PAD.top} width={band} height={innerH} fill={active === i ? '#f3f6fb' : 'transparent'} />
              {series.map((s, k) => {
                const v = s.data[i] ?? 0;
                const h = Math.max(0, (v / max) * innerH);
                const x = x0 + k * (barW + 2);
                const y = PAD.top + innerH - h;
                if (h <= 0) return null;
                const rr = Math.min(r, h);
                return (
                  <path
                    key={s.name}
                    d={`M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + barW - rr} Q${x + barW},${y} ${x + barW},${y + rr} V${y + h} Z`}
                    fill={colors[k]}
                  />
                );
              })}
            </g>
          );
        })}
      </Frame>
      <Tooltip tip={tip} />
      <Legend items={series.map((s, i) => ({ name: s.name, color: colors[i] }))} />
    </div>
  );
}

export function LineChart({ labels, series, format = fmtNumber, height = 260 }: XYProps) {
  const [hover, setHover] = useState<number | null>(null);
  const { ref, width: W } = useWidth();
  const max = niceMax(Math.max(0, ...series.flatMap((s) => s.data)));
  const { band, bottom } = axisLayout(labels, W);
  const innerH = height - PAD.top - bottom;
  const xAt = (i: number) => PAD.left + band * i + band / 2;
  const yAt = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const colors = series.map((_, i) => SERIES_COLORS[i % SERIES_COLORS.length]);
  const tip: Tip | null =
    hover === null
      ? null
      : {
          x: (xAt(hover) / W) * 100,
          y: PAD.top,
          title: labels[hover],
          rows: series.map((s, k) => ({ color: colors[k], name: s.name, value: format(s.data[hover] ?? 0) })),
        };

  return (
    <div className="chart" ref={ref}>
      <Frame max={max} height={height} width={W} labels={labels} onLeave={() => setHover(null)}>
        {series.map((s, k) => {
          const pts = s.data.map((v, i) => `${xAt(i)},${yAt(v)}`);
          const area = `M${xAt(0)},${yAt(0)} L${pts.join(' L')} L${xAt(s.data.length - 1)},${yAt(0)} Z`;
          return (
            <g key={s.name}>
              {series.length === 1 && <path d={area} fill={colors[k]} opacity={0.1} />}
              <polyline points={pts.join(' ')} fill="none" stroke={colors[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            </g>
          );
        })}
        {hover !== null && (
          <>
            <line x1={xAt(hover)} x2={xAt(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke="#cbd5e1" strokeWidth={1} />
            {series.map((s, k) => (
              <circle key={s.name} cx={xAt(hover)} cy={yAt(s.data[hover] ?? 0)} r={4.5} fill={colors[k]} stroke="#fff" strokeWidth={2} />
            ))}
          </>
        )}
        {labels.map((l, i) => (
          <rect key={`${l}-${i}`} x={PAD.left + band * i} y={PAD.top} width={band} height={innerH} fill="transparent" onMouseEnter={() => setHover(i)} />
        ))}
      </Frame>
      <Tooltip tip={tip} />
      <Legend items={series.map((s, i) => ({ name: s.name, color: colors[i] }))} />
    </div>
  );
}

export function DonutChart({ labels, data, format = fmtNumber, size = 200 }: { labels: string[]; data: number[]; format?: Formatter; size?: number }) {
  const [active, setActive] = useState<number | null>(null);
  const items = labels.map((l, i) => ({ label: l, value: data[i] ?? 0, color: SERIES_COLORS[i % SERIES_COLORS.length] })).filter((x) => x.value > 0);
  const total = items.reduce((s, x) => s + x.value, 0);
  const R = size / 2;
  const r = R * 0.62;
  let angle = -Math.PI / 2;
  const gap = items.length > 1 ? 2 / R : 0;

  const arc = (a0: number, a1: number) => {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rad: number, a: number) => `${R + rad * Math.cos(a)},${R + rad * Math.sin(a)}`;
    return `M${p(R, a0)} A${R},${R} 0 ${large} 1 ${p(R, a1)} L${p(r, a1)} A${r},${r} 0 ${large} 0 ${p(r, a0)} Z`;
  };

  if (!total) return <div className="empty">Немає даних за період</div>;
  const shown = active !== null ? items[active] : null;

  return (
    <div className="donut">
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} onMouseLeave={() => setActive(null)}>
        {items.map((it, i) => {
          const sweep = (it.value / total) * Math.PI * 2;
          const a0 = angle + gap / 2;
          const a1 = angle + Math.max(sweep - gap / 2, gap / 2 + 0.0001);
          angle += sweep;
          const d = items.length === 1 ? arc(-Math.PI / 2, Math.PI * 1.4999) : arc(a0, a1);
          return <path key={it.label} d={d} fill={it.color} opacity={active === null || active === i ? 1 : 0.35} onMouseEnter={() => setActive(i)} />;
        })}
        <text x={R} y={R - 4} textAnchor="middle" fontSize={11} fill={AXIS_TEXT}>
          {shown ? shown.label : 'Разом'}
        </text>
        <text x={R} y={R + 14} textAnchor="middle" fontSize={14} fontWeight={700} fill="#0f172a">
          {format(shown ? shown.value : total)}
        </text>
      </svg>
      <ul className="donut-legend">
        {items.map((it, i) => (
          <li key={it.label} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
            <i className="swatch" style={{ background: it.color }} />
            <span className="grow">{it.label}</span>
            <b>{format(it.value)}</b>
            <span className="muted">{Math.round((it.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ChartView({ chart, type }: { chart: ReportChart; type?: ValueType | 'km' }) {
  const format = formatterFor(type);
  if (chart.kind === 'pie') return <DonutChart labels={chart.labels} data={chart.series[0]?.data ?? []} format={format} />;
  if (chart.kind === 'line') return <LineChart labels={chart.labels} series={chart.series} format={format} />;
  return <BarChart labels={chart.labels} series={chart.series} format={format} />;
}
