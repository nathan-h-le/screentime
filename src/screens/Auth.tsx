import { useState, type FormEvent } from 'react';
import { tr } from '../lib/i18n';
import { useStore } from '../lib/store';

function errorText(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) return tr('Wrong email or password.', 'Sai email hoặc mật khẩu.', 'Falsche E-Mail oder falsches Passwort.');
  if (code.includes('email-already-in-use')) return tr('This email already has an account. Please sign in.', 'Email này đã có tài khoản, hãy đăng nhập.', 'Für diese E-Mail gibt es schon ein Konto. Bitte melde dich an.');
  if (code.includes('weak-password')) return tr('The password needs at least 6 characters.', 'Mật khẩu cần ít nhất 6 ký tự.', 'Das Passwort braucht mindestens 6 Zeichen.');
  if (code.includes('invalid-email')) return tr('Invalid email.', 'Email không hợp lệ.', 'Ungültige E-Mail.');
  if (code.includes('network')) return tr('No connection. Try again later.', 'Không có mạng, thử lại sau.', 'Keine Verbindung. Versuch es später nochmal.');
  return tr('Something went wrong. Try again later.', 'Có lỗi, thử lại sau.', 'Etwas ist schiefgelaufen. Versuch es später nochmal.');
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
    if (!email.trim()) return setMsg({ text: tr('Enter your email first.', 'Nhập email trước đã.', 'Gib zuerst deine E-Mail ein.') });
    try {
      await resetPassword(email.trim());
      setMsg({ text: tr('Password reset email sent.', 'Đã gửi email đặt lại mật khẩu.', 'E-Mail zum Zurücksetzen gesendet.'), ok: true });
    } catch (err) {
      setMsg({ text: errorText(err) });
    }
  };

  return (
    <div className="app auth">
      <img src={`${import.meta.env.BASE_URL}icon-192.png`} width={96} height={96} alt="" className="auth-logo" />
      <h1 className="wordmark big">ScreenTime</h1>
      <p className="auth-tag">{tr('Keep your iPhone Screen Time history and look back any time.', 'Lưu lịch sử thời gian dùng iPhone, xem lại bất cứ lúc nào.', 'Bewahre deinen Bildschirmzeit-Verlauf auf und schau jederzeit zurück.')}</p>
      <form className="card auth-form" onSubmit={submit}>
        <input className="field" type="email" autoComplete="email" placeholder="Email" aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input
          className="field"
          type="password"
          autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          placeholder={tr('Password', 'Mật khẩu', 'Passwort')}
          aria-label={tr('Password', 'Mật khẩu', 'Passwort')}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          minLength={6}
          required
        />
        {msg && <p className={`hint ${msg.ok ? 'good' : 'warn'}`}>{msg.text}</p>}
        <button className="btn primary" disabled={busy}>
          {mode === 'in' ? tr('Sign in', 'Đăng nhập', 'Anmelden') : tr('Create account', 'Tạo tài khoản', 'Konto erstellen')}
        </button>
        <button type="button" className="link" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
          {mode === 'in' ? tr('No account? Create one', 'Chưa có tài khoản? Tạo mới', 'Kein Konto? Jetzt erstellen') : tr('Have an account? Sign in', 'Đã có tài khoản? Đăng nhập', 'Schon ein Konto? Anmelden')}
        </button>
        {mode === 'in' && (
          <button type="button" className="link" onClick={forgot}>
            {tr('Forgot password', 'Quên mật khẩu', 'Passwort vergessen')}
          </button>
        )}
      </form>
      <button className="btn ghost" onClick={continueAsGuest}>
        {tr('Use on this device, no sync', 'Dùng trên máy này, không đồng bộ', 'Nur auf diesem Gerät, ohne Sync')}
      </button>
    </div>
  );
}
