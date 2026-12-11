import { useStore } from '../lib/store';
import type { Range } from '../lib/types';

const OPTS: Array<[Range, string]> = [['7', '7 ngày'], ['14', '14 ngày'], ['28', '28 ngày'], ['all', 'Tất cả']];

export function RangeSeg() {
  const { range, setRange } = useStore();
  return (
    <div className="seg" role="group" aria-label="Khoảng thời gian" id="rangeSeg">
      {OPTS.map(([r, label]) => (
        <button key={r} data-range={r} aria-pressed={range === r} className={range === r ? 'on' : ''} onClick={() => setRange(r)}>
          {label}
        </button>
      ))}
    </div>
  );
}
