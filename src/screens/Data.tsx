import { useEffect, useState, type ChangeEvent } from 'react';
import { toast } from '../components/Toast';
import { toCSV } from '../lib/csv';
import { today } from '../lib/dates';
import { importText, type ImportMessage } from '../lib/importer';
import { useStore } from '../lib/store';
import { aliasList, setAlias, useAlias } from '../lib/alias';

export function Data({ msg, setMsg }: { msg: ImportMessage | null; setMsg: (m: ImportMessage | null) => void }) {
  const { realRows, importRows, lastBackup, markBackup, cloud, user, guest, signOut, leaveGuest, lastAuto, shortcutToken } = useStore();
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
    await run(await f.text(), `file “${f.name}”`);
    e.target.value = '';
  };
  const onPaste = async () => {
    if (!paste.trim()) return toast('Ô dán đang trống');
    const m = await run(paste, 'ô dán');
    if (m.ok) setPaste('');
  };
  const onClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (!t.trim()) return toast('Clipboard trống');
      await run(t, 'clipboard');
    } catch {
      toast('Không đọc được clipboard. Hãy dán thủ công vào ô.');
    }
  };

  const exportFile = async () => {
    if (!realRows.length) return toast('Chưa có dữ liệu thật để xuất');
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
      if ((e as Error).name !== 'AbortError') toast('Không xuất được file: ' + (e as Error).message);
    }
  };
  const copy = async () => {
    if (!realRows.length) return toast('Chưa có dữ liệu thật để sao chép');
    try {
      await navigator.clipboard.writeText(toCSV(realRows));
      markBackup();
      toast(`Đã sao chép ${realRows.length} dòng`);
    } catch {
      setPaste(toCSV(realRows));
      toast('Không ghi được clipboard, CSV đã nằm trong ô dán để bạn tự sao chép');
    }
  };

  const copyToken = async () => {
    const t = shortcutToken();
    if (!t) return toast('Hãy đăng nhập trước');
    try {
      await navigator.clipboard.writeText(t);
      toast('Đã sao chép mã kết nối');
    } catch {
      setPaste(t);
      toast('Không ghi được clipboard, mã đã nằm trong ô dán để bạn tự sao chép');
    }
  };

  return (
    <>
      <header className="top">
        <h1 className="page-title">Dữ liệu</h1>
      </header>

      <section className="card" id="importCard">
        <h2 className="card-title">Nhập dữ liệu</h2>
        <p className="hint first">
          CSV dạng <code>date,app,minutes</code> (date là YYYY-MM-DD). Nhập lại cùng ngày và app sẽ ghi đè số cũ.
        </p>
        <label className="btn primary" htmlFor="fileInput">
          Chọn file CSV
        </label>
        <input type="file" id="fileInput" hidden accept=".csv,text/csv,text/plain,text/comma-separated-values" onChange={onFile} />
        <textarea
          id="pasteBox"
          className="field mono"
          placeholder="Hoặc dán nội dung CSV vào đây…"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
        />
        <div className="btns">
          <button className="btn" id="pasteBtn" onClick={onPaste}>
            Nhập từ ô dán
          </button>
          <button className="btn" id="clipBtn" onClick={onClipboard}>
            Dán từ clipboard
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
          <h2 className="card-title">Tự động từ Shortcut</h2>
          <p className="hint first">
            Shortcut có thể gửi dữ liệu thẳng lên tài khoản này, app tự nạp khi mở. Bấm nút dưới để sao chép mã kết nối rồi dán vào
            Shortcut. Giữ mã này riêng tư; muốn thu hồi thì đổi mật khẩu tài khoản.
          </p>
          <button className="btn" id="tokenBtn" onClick={copyToken}>
            Sao chép mã kết nối
          </button>
          <p className="hint" id="autoInfo">
            {lastAuto
              ? `Lần nhận gần nhất: ${lastAuto.count} dòng${/^\d{4}-/.test(lastAuto.at) ? `, gửi lúc ${new Date(lastAuto.at).toLocaleString('vi-VN')}` : ''}.`
              : 'Chưa nhận dữ liệu nào từ Shortcut.'}
          </p>
        </section>
      )}

      <RenameCard />

      <section className="card">
        <h2 className="card-title">Sao lưu</h2>
        <p className="hint first">
          {user ? 'Dữ liệu đã đồng bộ lên tài khoản, và vẫn có một bản trên máy này.' : 'Dữ liệu chỉ nằm trên máy này. Nên xuất CSV định kỳ (ví dụ mỗi tuần).'}
        </p>
        <div className="btns">
          <button className="btn primary" id="exportBtn" onClick={exportFile}>
            Xuất file CSV
          </button>
          <button className="btn" id="copyBtn" onClick={copy}>
            Sao chép CSV
          </button>
        </div>
        <p className="hint" id="backupInfo">
          {!realRows.length ? 'Chưa có dữ liệu thật để xuất.' : lastBackup ? `Lần sao lưu gần nhất: ${new Date(lastBackup).toLocaleString('vi-VN')}` : 'Chưa sao lưu lần nào.'}
        </p>
      </section>

      <section className="card">
        <h2 className="card-title">Tài khoản</h2>
        {!cloud && <p className="hint first">Bản này chưa bật đồng bộ, dữ liệu lưu trên máy.</p>}
        {cloud && user && (
          <>
            <p className="hint first">Đang đồng bộ với {user.email}.</p>
            <button className="btn" onClick={() => void signOut()}>
              Đăng xuất
            </button>
          </>
        )}
        {cloud && !user && guest && (
          <>
            <p className="hint first">Bạn đang dùng trên máy này, chưa đồng bộ.</p>
            <button className="btn primary" onClick={leaveGuest}>
              Đăng nhập để đồng bộ
            </button>
          </>
        )}
        <p className="hint" id="storageInfo">
          {persist === null ? '' : persist ? 'Bộ nhớ trên máy: đã được lưu lâu dài (persistent).' : 'Bộ nhớ trên máy: trình duyệt chưa cho lưu lâu dài, nhớ sao lưu.'}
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
    toast(name && name !== cur ? `Đã đổi thành "${name.trim()}"` : 'Đã dùng lại tên gốc');
    setName('');
  };
  return (
    <section className="card" id="renameCard">
      <h2 className="card-title">Đổi tên hiển thị</h2>
      <p className="hint first">Ví dụ đổi "point-habit-71d3f.web.app" thành "Point Habit". Chỉ đổi chữ hiện trong app, file CSV vẫn giữ tên gốc.</p>
      <select
        className="field"
        id="renameApp"
        aria-label="Chọn app"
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
          Lưu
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
                Bỏ
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
