import { useEffect, useState } from 'react';

const EVT = 'st-toast';
export const toast = (text: string) => window.dispatchEvent(new CustomEvent(EVT, { detail: text }));

export function Toast() {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      setText((e as CustomEvent<string>).detail);
      clearTimeout(t);
      t = setTimeout(() => setText(null), 2600);
    };
    window.addEventListener(EVT, on);
    return () => window.removeEventListener(EVT, on);
  }, []);
  return (
    <div className={`toast${text ? ' show' : ''}`} role="status">
      {text}
    </div>
  );
}
