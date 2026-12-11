import { useState, type FormEvent } from 'react';
import { useStore } from '../lib/store';

function errorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return 'Sai email hoặc mật khẩu.';
  if (code.includes('email-already-in-use')) return 'Email này đã có tài khoản, hãy đăng nhập.';
  if (code.includes('weak-password')) return 'Mật khẩu cần ít nhất 6 ký tự.';
  if (code.includes('invalid-email')) return 'Email không hợp lệ.';
  if (code.includes('network')) return 'Không có mạng, thử lại sau.';
  return 'Có lỗi, thử lại sau.';
}

export function Auth() {
  const { signIn, signUp, resetPassword, continueAsGuest } = useStore();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok?: boolean } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      if (mode === 'in') await signIn(email.trim(), password);
      else await signUp(email.trim(), password);
    } catch (err) {
      setMsg({ text: errorText(err) });
    } finally {
      setBusy(false);
    }
  };
  const forgot = async () => {
    if (!email.trim()) return setMsg({ text: 'Nhập email trước đã.' });
    try {
      await resetPassword(email.trim());
      setMsg({ text: 'Đã gửi email đặt lại mật khẩu.', ok: true });
    } catch (err) {
      setMsg({ text: errorText(err) });
    }
  };

  return (
    <div className="app auth">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} width={96} height={96} alt="" className="auth-logo" />
      <h1 className="wordmark big">ScreenTime</h1>
      <p className="auth-tag">Lưu lịch sử thời gian dùng iPhone, xem lại bất cứ lúc nào.</p>
      <form className="card auth-form" onSubmit={submit}>
        <input className="field" type="email" autoComplete="email" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          className="field"
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          placeholder="Mật khẩu"
          aria-label="Mật khẩu"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={6}
          required
        />
        {msg && <p className={`hint ${msg.ok ? 'good' : 'warn'}`}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>
          {mode === 'in' ? 'Đăng nhập' : 'Tạo tài khoản'}
        </button>
        <button type="button" className="link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? 'Chưa có tài khoản? Tạo mới' : 'Đã có tài khoản? Đăng nhập'}
        </button>
        {mode === 'in' && (
          <button type="button" className="link" onClick={forgot}>
            Quên mật khẩu
          </button>
        )}
      </form>
      <button className="btn ghost" onClick={continueAsGuest}>
        Dùng trên máy này, không đồng bộ
      </button>
    </div>
  );
}
