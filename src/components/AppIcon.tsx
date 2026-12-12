import { useEffect, useState } from 'react';
import { useAlias } from '../lib/alias';
import { hueOf, iconNow, lookupIcon, type IconInfo } from '../lib/icons';

// Web app của chủ dự án: dùng luôn icon có sẵn.
const OWN: Record<string, string> = { 'nathan-h-le.github.io': `${import.meta.env.BASE_URL}icon-192.png` };

/** Icon nhỏ cạnh tên app. Ảnh lỗi hoặc chưa tìm được thì hiện chữ cái đầu. */
export function AppIcon({ name }: { name: string }) {
  const label = useAlias()(name);
  const [info, setInfo] = useState<IconInfo | null>(() => iconNow(name));
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    setBroken(false);
    const now = iconNow(name);
    setInfo(now);
    if (now) return;
    let live = true;
    lookupIcon(name).then((i) => live && setInfo(i));
    return () => {
      live = false;
    };
  }, [name]);
  if (OWN[name]) return <img className="app-icon" src={OWN[name]} alt="" />;
  if (info?.kind === 'img' && !broken)
    return <img className="app-icon" src={info.src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} />;
  const first = [...label.trim()][0]?.toUpperCase() ?? '?';
  if (info?.kind === 'site')
    return (
      <span className="app-icon site" aria-hidden="true">
        {first}
      </span>
    );
  return (
    <span className="app-icon letter" aria-hidden="true" style={{ ['--h' as string]: hueOf(label) }}>
      {first}
    </span>
  );
}
