import { tr } from '../lib/i18n';
import { useStore } from '../lib/store';

export function SampleBanner({ onGo }: { onGo?: () => void }) {
  const { isSample } = useStore();
  if (!isSample) return null;
  return (
    <div className="banner" id="sampleBanner">
      <strong>{tr('This is SAMPLE DATA.', 'Đang hiển thị DỮ LIỆU MẪU.', 'Das sind BEISPIELDATEN.')}</strong>{' '}
      {tr(
        'These are not your numbers. Sample data disappears after your first import.',
        'Đây không phải số liệu của bạn. Dữ liệu mẫu tự ẩn khi bạn nhập CSV đầu tiên.',
        'Das sind nicht deine Zahlen. Die Beispieldaten verschwinden nach dem ersten Import.',
      )}
      {onGo && (
        <button className="link" onClick={onGo}>
          {tr('Import data →', 'Nhập dữ liệu →', 'Daten importieren →')}
        </button>
      )}
    </div>
  );
}
