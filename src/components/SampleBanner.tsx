import { useStore } from '../lib/store';

export function SampleBanner({ onGo }: { onGo?: () => void }) {
  const { isSample } = useStore();
  if (!isSample) return null;
  return (
    <div className="banner" id="sampleBanner">
      <strong>Đang hiển thị DỮ LIỆU MẪU.</strong> Đây không phải số liệu của bạn. Dữ liệu mẫu tự ẩn khi bạn nhập CSV đầu tiên.
      {onGo && (
        <button className="link" onClick={onGo}>
          Nhập dữ liệu →
        </button>
      )}
    </div>
  );
}
