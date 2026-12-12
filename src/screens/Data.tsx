import { useEffect, useState, type ChangeEvent } from 'react';
import { toast } from '../components/Toast';
import { toCSV } from '../lib/csv';
import { fmtMin, today } from '../lib/dates';
import { lang, langChoice, locale, setLang, tr, type LangChoice } from '../lib/i18n';
import { iconsEnabled, setIconsEnabled } from '../lib/icons';
import { importText, type ImportMessage } from '../lib/importer';
import { useStore } from '../lib/store';
import { aliasList, setAlias, useAlias } from '../lib/alias';

export function Data({ msg, setMsg }: { msg: ImportMessage | null; setMsg: (m: ImportMessage | null) => void }) {
  const { realRows, importRows, lastBackup, markBackup, cloud, user, guest, signOut, leaveGuest, lastAuto, shortcutToken, dailyGoal, setDailyGoal } = useStore();
  const [icons, setIcons] = useState(iconsEnabled);
  const [paste, setPaste] = useState('');
  const [persist, setPersist] = useState<boolean | null>(null);

  useEffect(() => {
    const st = navigator.storage;
    if (!st?.persist) return;
    void (async () => {
      try {
        setPersist((await st.persisted()) || (await st.persist()));
      } catch {
        /* bỏ qua */
      }
    })();
  }, []);

  const run = async (text: string, source: string) => {
    const m = await importText(text, source, importRows);
    setMsg(m);
    if (m.ok) toast(m.text.split(' (')[0]);
    return m;
  };

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    await run(await f.text(), tr(`file “${f.name}”`, `file “${f.name}”`, `Datei „${f.name}“`));
    e.target.value = '';
  };
  const onPaste = async () => {
    if (!paste.trim()) return toast(tr('The paste box is empty', 'Ô dán đang trống', 'Das Einfügefeld ist leer'));
    const m = await run(paste, tr('paste box', 'ô dán', 'Einfügefeld'));
    if (m.ok) setPaste('');
  };
  const onClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) return toast(tr('Clipboard is empty', 'Clipboard trống', 'Zwischenablage ist leer'));
      await run(t, tr('clipboard', 'clipboard', 'Zwischenablage'));
    } catch {
      toast(tr('Could not read the clipboard. Paste into the box by hand.', 'Không đọc được clipboard. Hãy dán thủ công vào ô.', 'Zwischenablage nicht lesbar. Bitte von Hand einfügen.'));
    }
  };

  const exportFile = async () => {
    if (!realRows.length) return toast(tr('No real data to export yet', 'Chưa có dữ liệu thật để xuất', 'Noch keine echten Daten zum Exportieren'));
    const name = `ScreenTime_Data_${today()}.csv`;
    const file = new File([toCSV(realRows)], name, { type: 'text/csv' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: name });
      else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 1000);
      }
      markBackup();
    } catch (e) {
      if ((e as Error).name !== 'AbortError') toast(tr('Could not export: ', 'Không xuất được file: ', 'Export fehlgeschlagen: ') + (e as Error).message);
    }
  };
  const copy = async () => {
    if (!realRows.length) return toast(tr('No real data to copy yet', 'Chưa có dữ liệu thật để sao chép', 'Noch keine echten Daten zum Kopieren'));
    try {
      await navigator.clipboard.writeText(toCSV(realRows));
      markBackup();
      toast(tr(`Copied ${realRows.length} rows`, `Đã sao chép ${realRows.length} dòng`, `${realRows.length} Zeilen kopiert`));
    } catch {
      setPaste(toCSV(realRows));
      toast(tr('Could not write the clipboard; the CSV is in the paste box for you to copy', 'Không ghi được clipboard, CSV đã nằm trong ô dán để bạn tự sao chép', 'Zwischenablage nicht beschreibbar; die CSV steht zum Kopieren im Einfügefeld'));
    }
  };

  const copyToken = async () => {
    const t = shortcutToken();
    if (!t) return toast(tr('Please sign in first', 'Hãy đăng nhập trước', 'Bitte zuerst anmelden'));
    try {
      await navigator.clipboard.writeText(t);
      toast(tr('Connection code copied', 'Đã sao chép mã kết nối', 'Verbindungscode kopiert'));
    } catch {
      setPaste(t);
      toast(tr('Could not write the clipboard; the code is in the paste box for you to copy', 'Không ghi được clipboard, mã đã nằm trong ô dán để bạn tự sao chép', 'Zwischenablage nicht beschreibbar; der Code steht zum Kopieren im Einfügefeld'));
    }
  };

  return (
    <>
      <header className="top">
        <h1 className="page-title">{tr('Data', 'Dữ liệu', 'Daten')}</h1>
      </header>

      <section className="card" id="importCard">
        <h2 className="card-title">{tr('Import data', 'Nhập dữ liệu', 'Daten importieren')}</h2>
        <p className="hint first">
          {tr('CSV with columns', 'CSV dạng', 'CSV mit Spalten')} <code>date,app,minutes</code>{' '}
          {tr(
            '(date as YYYY-MM-DD). Importing the same day and app again replaces the old number.',
            '(date là YYYY-MM-DD). Nhập lại cùng ngày và app sẽ ghi đè số cũ.',
            '(Datum als JJJJ-MM-TT). Derselbe Tag und dieselbe App ersetzen den alten Wert.',
          )}
        </p>
        <label className="btn primary" htmlFor="fileInput">
          {tr('Choose CSV file', 'Chọn file CSV', 'CSV-Datei wählen')}
        </label>
        <input type="file" id="fileInput" hidden accept=".csv,text/csv,text/plain,text/comma-separated-values" onChange={onFile} />
        <textarea
          id="pasteBox"
          className="field mono"
          placeholder={tr('Or paste CSV here…', 'Hoặc dán nội dung CSV vào đây…', 'Oder CSV hier einfügen…')}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
        />
        <div className="btns">
          <button className="btn" id="pasteBtn" onClick={onPaste}>
            {tr('Import from box', 'Nhập từ ô dán', 'Aus Feld importieren')}
          </button>
          <button className="btn" id="clipBtn" onClick={onClipboard}>
            {tr('Paste from clipboard', 'Dán từ clipboard', 'Aus Zwischenablage')}
          </button>
        </div>
        {msg && (
          <p className={`msg ${msg.ok ? 'good' : 'warn'}`} id="importMsg" aria-live="polite">
            {msg.text}
          </p>
        )}
      </section>

      {cloud && user && (
        <section className="card" id="autoCard">
          <h2 className="card-title">{tr('Automatic from the shortcut', 'Tự động từ Shortcut', 'Automatisch vom Kurzbefehl')}</h2>
          <p className="hint first">
            {tr(
              'The shortcut can send data straight to this account; the app loads it when opened. Copy the connection code below and paste it into the shortcut. Keep it private; change your password to revoke it.',
              'Shortcut có thể gửi dữ liệu thẳng lên tài khoản này, app tự nạp khi mở. Bấm nút dưới để sao chép mã kết nối rồi dán vào Shortcut. Giữ mã này riêng tư; muốn thu hồi thì đổi mật khẩu tài khoản.',
              'Der Kurzbefehl kann Daten direkt an dieses Konto senden; die App lädt sie beim Öffnen. Kopiere den Verbindungscode und füge ihn in den Kurzbefehl ein. Halte ihn geheim; zum Widerrufen das Passwort ändern.',
            )}
          </p>
          <button className="btn" id="tokenBtn" onClick={copyToken}>
            {tr('Copy connection code', 'Sao chép mã kết nối', 'Verbindungscode kopieren')}
          </button>
          <p className="hint" id="autoInfo">
            {lastAuto
              ? tr('Last received: ', 'Lần nhận gần nhất: ', 'Zuletzt erhalten: ') +
                tr(`${lastAuto.count} rows`, `${lastAuto.count} dòng`, `${lastAuto.count} Zeilen`) +
                (/^\d{4}-/.test(lastAuto.at) ? tr(', sent ', ', gửi lúc ', ', gesendet ') + new Date(lastAuto.at).toLocaleString(locale) : '') +
                '.'
              : tr('Nothing received from the shortcut yet.', 'Chưa nhận dữ liệu nào từ Shortcut.', 'Noch nichts vom Kurzbefehl erhalten.')}
          </p>
        </section>
      )}

      <section className="card" id="goalCard">
        <h2 className="card-title">{tr('Daily goal', 'Mục tiêu mỗi ngày', 'Tagesziel')}</h2>
        <p className="hint first">
          {tr(
            'Total screen time you aim to stay under. Shown as a ring and a line on the charts.',
            'Tổng thời gian dùng bạn muốn giữ dưới mức này. Hiện thành vòng tròn và đường kẻ trên biểu đồ.',
            'Gesamte Bildschirmzeit, unter der du bleiben willst. Erscheint als Ring und Linie in den Diagrammen.',
          )}
        </p>
        <div className="stepper">
          <button className="pn-btn" aria-label="−15" disabled={dailyGoal <= 0} onClick={() => setDailyGoal(Math.max(0, dailyGoal - 15))}>
            −
          </button>
          <b className="stepper-val" id="dailyGoalVal">
            {dailyGoal > 0 ? fmtMin(dailyGoal) : tr('Off', 'Tắt', 'Aus')}
          </b>
          <button className="pn-btn" aria-label="+15" disabled={dailyGoal >= 720} onClick={() => setDailyGoal(Math.min(720, (dailyGoal || 105) + 15))}>
            +
          </button>
        </div>
      </section>

      <RenameCard />

      <section className="card" id="prefsCard">
        <h2 className="card-title">{tr('Language and privacy', 'Ngôn ngữ và quyền riêng tư', 'Sprache und Datenschutz')}</h2>
        <select
          className="field"
          id="langSelect"
          aria-label={tr('Language', 'Ngôn ngữ', 'Sprache')}
          value={langChoice()}
          onChange={(e) => setLang(e.target.value as LangChoice)}
        >
          <option value="auto">{tr('Device language', 'Theo ngôn ngữ máy', 'Gerätesprache')} ({lang === 'vi' ? 'Tiếng Việt' : lang === 'de' ? 'Deutsch' : 'English'})</option>
          <option value="en">English</option>
          <option value="vi">Tiếng Việt</option>
          <option value="de">Deutsch</option>
        </select>
        <label className="toggle">
          <input
            type="checkbox"
            id="iconToggle"
            checked={icons}
            onChange={(e) => {
              setIconsEnabled(e.target.checked);
              setIcons(e.target.checked);
              location.reload();
            }}
          />
          <span>{tr('App icons from the App Store', 'Icon app từ App Store', 'App-Symbole aus dem App Store')}</span>
        </label>
        <p className="hint">
          {tr(
            "To show icons, app names (not usage times) are looked up in Apple's App Store. Turn this off to show letters instead.",
            'Để hiện icon, tên app (không kèm thời gian dùng) được tra trên App Store của Apple. Tắt đi thì hiện chữ cái đầu.',
            'Für die Symbole werden App-Namen (keine Nutzungszeiten) im App Store von Apple nachgeschlagen. Aus: Anfangsbuchstaben.',
          )}
        </p>
      </section>

      <section className="card">
        <h2 className="card-title">{tr('Backup', 'Sao lưu', 'Sicherung')}</h2>
        <p className="hint first">
          {user
            ? tr('Data is synced to your account, with a copy on this device.', 'Dữ liệu đã đồng bộ lên tài khoản, và vẫn có một bản trên máy này.', 'Die Daten sind mit deinem Konto synchronisiert, mit einer Kopie auf diesem Gerät.')
            : tr('Data lives only on this device. Export a CSV regularly (e.g. weekly).', 'Dữ liệu chỉ nằm trên máy này. Nên xuất CSV định kỳ (ví dụ mỗi tuần).', 'Die Daten liegen nur auf diesem Gerät. Exportiere regelmäßig eine CSV (z. B. wöchentlich).')}
        </p>
        <div className="btns">
          <button className="btn primary" id="exportBtn" onClick={exportFile}>
            {tr('Export CSV', 'Xuất file CSV', 'CSV exportieren')}
          </button>
          <button className="btn" id="copyBtn" onClick={copy}>
            {tr('Copy CSV', 'Sao chép CSV', 'CSV kopieren')}
          </button>
        </div>
        <p className="hint" id="backupInfo">
          {!realRows.length
            ? tr('No real data to export yet.', 'Chưa có dữ liệu thật để xuất.', 'Noch keine echten Daten zum Exportieren.')
            : lastBackup
              ? tr('Last backup: ', 'Lần sao lưu gần nhất: ', 'Letzte Sicherung: ') + new Date(lastBackup).toLocaleString(locale)
              : tr('No backup yet.', 'Chưa sao lưu lần nào.', 'Noch keine Sicherung.')}
        </p>
      </section>

      <section className="card">
        <h2 className="card-title">{tr('Account', 'Tài khoản', 'Konto')}</h2>
        {!cloud && <p className="hint first">{tr('Sync is not enabled in this build; data stays on this device.', 'Bản này chưa bật đồng bộ, dữ liệu lưu trên máy.', 'Sync ist in dieser Version aus; die Daten bleiben auf dem Gerät.')}</p>}
        {cloud && user && (
          <>
            <p className="hint first">{tr('Syncing with', 'Đang đồng bộ với', 'Synchronisiert mit')} {user.email}.</p>
            <button className="btn" onClick={() => void signOut()}>
              {tr('Sign out', 'Đăng xuất', 'Abmelden')}
            </button>
          </>
        )}
        {cloud && !user && guest && (
          <>
            <p className="hint first">{tr('You are using this device only, without sync.', 'Bạn đang dùng trên máy này, chưa đồng bộ.', 'Du nutzt nur dieses Gerät, ohne Sync.')}</p>
            <button className="btn primary" onClick={leaveGuest}>
              {tr('Sign in to sync', 'Đăng nhập để đồng bộ', 'Zum Synchronisieren anmelden')}
            </button>
          </>
        )}
        <p className="hint" id="storageInfo">
          {persist === null
            ? ''
            : persist
              ? tr('Device storage: persistent.', 'Bộ nhớ trên máy: đã được lưu lâu dài (persistent).', 'Gerätespeicher: dauerhaft.')
              : tr('Device storage: the browser has not granted persistent storage, so back up.', 'Bộ nhớ trên máy: trình duyệt chưa cho lưu lâu dài, nhớ sao lưu.', 'Gerätespeicher: nicht dauerhaft freigegeben, bitte sichern.')}
        </p>
      </section>
    </>
  );
}

/** Đổi tên hiển thị (chỉ đổi chữ trong app, dữ liệu và CSV giữ tên gốc). */
function RenameCard() {
  const { rows } = useStore();
  const al = useAlias();
  const apps = (() => {
    const t = new Map<string, number>();
    for (const r of rows) t.set(r.app, (t.get(r.app) ?? 0) + r.minutes);
    return [...t.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a);
  })();
  const [app, setApp] = useState('');
  const [name, setName] = useState('');
  const cur = app || apps[0] || '';
  const list = aliasList();
  const save = () => {
    if (!cur) return;
    setAlias(cur, name || cur);
    toast(name && name !== cur ? tr(`Renamed to "${name.trim()}"`, `Đã đổi thành "${name.trim()}"`, `Umbenannt in „${name.trim()}“`) : tr('Original name restored', 'Đã dùng lại tên gốc', 'Originalname wiederhergestellt'));
    setName('');
  };
  return (
    <section className="card" id="renameCard">
      <h2 className="card-title">{tr('Display names', 'Đổi tên hiển thị', 'Anzeigenamen')}</h2>
      <p className="hint first">
        {tr(
          'E.g. rename "point-habit-71d3f.web.app" to "Point Habit". Only the text in the app changes; the CSV keeps the original name.',
          'Ví dụ đổi "point-habit-71d3f.web.app" thành "Point Habit". Chỉ đổi chữ hiện trong app, file CSV vẫn giữ tên gốc.',
          'Z. B. "point-habit-71d3f.web.app" in "Point Habit" umbenennen. Nur der Text in der App ändert sich; die CSV behält den Originalnamen.',
        )}
      </p>
      <select
        className="field"
        id="renameApp"
        aria-label={tr('Choose app', 'Chọn app', 'App wählen')}
        value={cur}
        onChange={(e) => {
          setApp(e.target.value);
          setName('');
        }}
      >
        {apps.map((a) => (
          <option key={a} value={a}>
            {al(a) === a ? a : `${a} → ${al(a)}`}
          </option>
        ))}
      </select>
      <div className="btns rename-row">
        <input
          className="field"
          id="renameInput"
          placeholder={al(cur)}
          value={name}
          maxLength={40}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && save()}
        />
        <button className="btn primary" id="renameSave" onClick={save}>
          {tr('Save', 'Lưu', 'Sichern')}
        </button>
      </div>
      {list.length > 0 && (
        <ul className="alias-list">
          {list.map(([k, v]) => (
            <li key={k}>
              <span>
                <b>{v}</b>
                <span className="soft small"> · {k}</span>
              </span>
              <button className="link" onClick={() => setAlias(k, k)}>
                {tr('Remove', 'Bỏ', 'Entfernen')}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
