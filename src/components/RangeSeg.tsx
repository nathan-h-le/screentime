import { useStore } from '../lib/store';
import { tr } from '../lib/i18n';
import type { Range } from '../lib/types';

const OPTS: Array<[Range, string]> = [
  ['7', tr('7 days', '7 ngày', '7 Tage')],
  ['28', tr('28 days', '28 ngày', '28 Tage')],
  ['90', tr('90 days', '90 ngày', '90 Tage')],
  ['all', tr('All', 'Tất cả', 'Alle')],
];

export function RangeSeg() {
  const { range, setRange } = useStore();
  return (
    <div className="seg" role="group" aria-label={tr('Time range', 'Khoảng thời gian', 'Zeitraum')} id="rangeSeg">
      {OPTS.map(([r, label]) => (
        <button key={r} data-range={r} aria-pressed={range === r} className={range === r ? 'on' : ''} onClick={() => setRange(r)}>
          {label}
        </button>
      ))}
    </div>
  );
}
