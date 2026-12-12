import { useMemo, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { SampleBanner } from '../components/SampleBanner';
import { useAlias } from '../lib/alias';
import { ddmm, fmtMin, fmtShort, longDay, today } from '../lib/dates';
import { indexRows, lastDays, minutesOf, type DayIndex } from '../lib/dataset';
import {
  dailyScores,
  kindExplain,
  kindIcon,
  kindSign,
  kindTitle,
  passes,
  perfectStreak,
  progress,
  report,
  suggestions,
  type Goal,
  type GoalKind,
  type GoalReport,
} from '../lib/goals';
import { daysText, num, tr } from '../lib/i18n';
import { pct } from '../lib/period';
import { useStore } from '../lib/store';

const RANGES: Array<[number, string]> = [
  [7, tr('7 days', '7 ngày', '7 Tage')],
  [28, tr('28 days', '28 ngày', '28 Tage')],
  [90, tr('90 days', '90 ngày', '90 Tage')],
];

/** Vòng tiến độ 0…1. */
export function Ring({ value, size = 92, stroke = 12, cls = 'good', children }: { value: number; size?: number; stroke?: number; cls?: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className={`ring ${cls}`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-track" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          className="ring-val"
          strokeWidth={stroke}
          strokeDasharray={`${v * c} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-center">{children}</div>
    </div>
  );
}

export function Goals() {
  const { rows, goals, isSample } = useStore();
  const ix = useMemo(() => indexRows(rows), [rows]);
  const [n, setN] = useState(28);
  const [editing, setEditing] = useState<{ goal: Goal; isNew: boolean; lockApp?: boolean } | null>(null);
  const days = useMemo(() => lastDays(ix, n, today()), [ix, n]);
  const reports = useMemo(() => goals.map((g) => report(g, ix, days)), [goals, ix, days]);
  const add = () => setEditing({ goal: { app: '', kind: 'limit', minutes: 60, createdAt: Date.now() }, isNew: true });
  const edit = (g: Goal) => setEditing({ goal: g, isNew: !goals.some((x) => x.app === g.app), lockApp: goals.some((x) => x.app === g.app) });
  const limits = reports.filter((r) => r.goal.kind === 'limit');
  const targets = reports.filter((r) => r.goal.kind === 'target');

  return (
    <>
      <header className="top">
        <h1 className="page-title">{tr('Goals', 'Mục tiêu', 'Ziele')}</h1>
        <button className="chip" id="addGoal" onClick={add}>
          ＋ {tr('Add goal', 'Thêm mục tiêu', 'Ziel hinzufügen')}
        </button>
      </header>
      <SampleBanner />

      {!goals.length ? (
        <GoalsEmpty ix={ix} onAdd={add} onPick={(g) => setEditing({ goal: { ...g, createdAt: Date.now() }, isNew: true })} />
      ) : (
        <>
          <div className="seg" role="group" aria-label={tr('Time range', 'Khoảng thời gian', 'Zeitraum')}>
            {RANGES.map(([v, l]) => (
              <button key={v} className={n === v ? 'on' : ''} aria-pressed={n === v} onClick={() => setN(v)}>
                {l}
              </button>
            ))}
          </div>
          <GoalSummary ix={ix} goals={goals} reports={reports} days={days} />
          {ix.latest && <LatestDay ix={ix} goals={goals} day={ix.latest} onTap={edit} />}
          {limits.length > 0 && (
            <SectionHead icon={kindIcon('limit')} title={tr('Limits', 'Giới hạn', 'Limits')} sub={tr('Apps to use less', 'App muốn dùng ít đi', 'Weniger nutzen')} />
          )}
          {limits.map((r) => (
            <GoalCard key={r.goal.app} rep={r} onTap={() => edit(r.goal)} />
          ))}
          {targets.length > 0 && (
            <SectionHead icon={kindIcon('target')} title={tr('Targets', 'Mức tối thiểu', 'Mindestziele')} sub={tr('Apps to use more', 'App muốn dùng nhiều hơn', 'Mehr nutzen')} />
          )}
          {targets.map((r) => (
            <GoalCard key={r.goal.app} rep={r} onTap={() => edit(r.goal)} />
          ))}
        </>
      )}
      {editing && <GoalEditor ix={ix} initial={editing.goal} isNew={editing.isNew} lockApp={editing.lockApp} onClose={() => setEditing(null)} />}
    </>
  );
}

function SectionHead({ icon, title, sub }: { icon: string; title: string; sub: string }) {
  return (
    <h2 className="section-head">
      <span aria-hidden="true">{icon}</span> {title} <span className="soft small">{sub}</span>
    </h2>
  );
}

function GoalsEmpty({ ix, onAdd, onPick }: { ix: DayIndex; onAdd: () => void; onPick: (g: Goal) => void }) {
  const al = useAlias();
  const sug = suggestions(ix, new Set());
  return (
    <section className="card" id="goalsEmpty">
      <h2 className="card-title">{tr('Use your phone on purpose', 'Dùng điện thoại có chủ đích', 'Bewusster mit dem Handy')}</h2>
      <p className="hint first">
        {tr(
          'Pick apps to use less and apps to use more, then set a daily time for each.',
          'Chọn app muốn dùng ít đi và app muốn dùng nhiều hơn, rồi đặt thời gian mỗi ngày cho từng app.',
          'Wähle Apps, die du weniger, und Apps, die du mehr nutzen willst, und lege für jede eine Tageszeit fest.',
        )}
      </p>
      <ul className="kind-explain">
        {(['limit', 'target'] as GoalKind[]).map((k) => (
          <li key={k}>
            <span aria-hidden="true">{kindIcon(k)}</span>
            <span>
              <b>{kindTitle(k)}.</b> {kindExplain(k)}
            </span>
          </li>
        ))}
      </ul>
      <button className="btn primary" onClick={onAdd}>
        ＋ {tr('Add goal', 'Thêm mục tiêu', 'Ziel hinzufügen')}
      </button>
      {sug.length > 0 && (
        <>
          <p className="hint">{tr('Suggestions from your most used apps', 'Gợi ý từ các app bạn dùng nhiều nhất', 'Vorschläge aus deinen meistgenutzten Apps')}</p>
          <div className="sug-list">
            {sug.map((g) => (
              <button key={g.app} className="sug" onClick={() => onPick(g)}>
                <AppIcon name={g.app} />
                <span className="sug-name">{al(g.app)}</span>
                <span className="soft">≤ {fmtMin(g.minutes)}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function GoalSummary({ ix, goals, reports, days }: { ix: DayIndex; goals: Goal[]; reports: GoalReport[]; days: string[] }) {
  const scores = dailyScores(goals, ix, days);
  const met = reports.reduce((s, r) => s + r.passed, 0);
  const total = reports.reduce((s, r) => s + r.days.length, 0);
  const rate = total ? met / total : 0;
  const perfect = scores.filter((s) => s.met === s.total).length;
  const streak = perfectStreak(goals, ix);
  return (
    <section className="card" id="goalSummary">
      <div className="gs-row">
        <Ring value={rate}>
          <b className="ring-num">{pct(rate)}</b>
        </Ring>
        <div className="gs-text">
          <span className="soft small">{tr('On track', 'Mức đạt', 'Auf Kurs')}</span>
          <b className="gs-main">{tr(`${num(met)} of ${num(total)} goal-days met`, `Đạt ${num(met)}/${num(total)} lượt mục tiêu-ngày`, `${num(met)} von ${num(total)} Ziel-Tagen erreicht`)}</b>
          <span className="small">⭐ {tr(`${num(perfect)} perfect days`, `${num(perfect)} ngày đạt trọn vẹn`, `${num(perfect)} perfekte Tage`)}</span>
          {streak >= 2 && <span className="small">🔥 {tr(`${num(streak)}-day perfect streak`, `Chuỗi ${num(streak)} ngày đạt trọn vẹn`, `${num(streak)} perfekte Tage in Folge`)}</span>}
        </div>
      </div>
      {scores.length > 1 && (
        <div className="score-bars" role="img" aria-label={tr('Share of goals met per day', 'Tỉ lệ mục tiêu đạt mỗi ngày', 'Anteil erreichter Ziele pro Tag')}>
          {scores.map((s) => (
            <span key={s.day} title={`${ddmm(s.day)}: ${s.met}/${s.total}`} className={s.met === s.total ? 'full' : ''}>
              <i style={{ height: `${Math.max(4, (s.met / s.total) * 100)}%` }} />
            </span>
          ))}
        </div>
      )}
      {scores.length > 1 && (
        <div className="score-axis soft small">
          <span>{ddmm(scores[0].day)}</span>
          <span>{ddmm(scores[scores.length - 1].day)}</span>
        </div>
      )}
    </section>
  );
}

function LatestDay({ ix, goals, day, onTap }: { ix: DayIndex; goals: Goal[]; day: string; onTap: (g: Goal) => void }) {
  const met = goals.filter((g) => passes(g, minutesOf(ix, g.app, day))).length;
  return (
    <section className="card" id="latestGoals">
      <h2 className="card-title">{longDay(day)}</h2>
      <p className="hint first">{tr(`${num(met)} of ${num(goals.length)} goals met`, `Đạt ${num(met)}/${num(goals.length)} mục tiêu`, `${num(met)} von ${num(goals.length)} Zielen erreicht`)}</p>
      <ul className="goal-rows">
        {goals.map((g) => (
          <li key={g.app}>
            <GoalProgressRow goal={g} used={minutesOf(ix, g.app, day)} onTap={() => onTap(g)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function GoalProgressRow({ goal, used, onTap }: { goal: Goal; used: number; onTap: () => void }) {
  const al = useAlias();
  const ok = passes(goal, used);
  const p = progress(goal, used);
  return (
    <button className={`gp-row ${ok ? 'ok' : 'bad'}`} onClick={onTap}>
      <AppIcon name={goal.app} />
      <span className="gp-main">
        <span className="gp-top">
          <span className="gp-name">{al(goal.app)}</span>
          <span className="soft small">
            {fmtShort(used)} / {fmtShort(goal.minutes)}
          </span>
        </span>
        <span className="gp-bar">
          <span style={{ width: `${Math.max(3, Math.min(1, p) * 100)}%` }} />
        </span>
      </span>
      <span className="gp-mark" aria-label={ok ? tr('met', 'đạt', 'erreicht') : tr('not met', 'chưa đạt', 'nicht erreicht')}>
        {ok ? '✓' : '✕'}
      </span>
    </button>
  );
}

export function GoalCard({ rep, onTap, showName = true }: { rep: GoalReport; onTap?: () => void; showName?: boolean }) {
  const al = useAlias();
  const g = rep.goal;
  const recent = rep.days.slice(-14);
  return (
    <section className="card goal-card" onClick={onTap} role={onTap ? 'button' : undefined} tabIndex={onTap ? 0 : undefined}>
      <div className="gc-head">
        {showName && <AppIcon name={g.app} />}
        <div className="gc-title">
          <b>{showName ? al(g.app) : kindTitle(g.kind)}</b>
          <span className="soft small">
            {kindIcon(g.kind)} {kindTitle(g.kind)} {kindSign(g.kind)} {fmtMin(g.minutes)}
          </span>
        </div>
        <div className="gc-rate">
          <b>{pct(rep.rate)}</b>
          <span className="soft small">
            {num(rep.passed)}/{num(rep.days.length)} {tr('days', 'ngày', 'Tage')}
          </span>
        </div>
      </div>
      {recent.length > 0 && (
        <div className="gc-dots">
          {recent.map((d) => (
            <span key={d.day} className={d.passed ? 'ok' : 'bad'} title={`${ddmm(d.day)}: ${fmtMin(d.used)}`}>
              {d.passed ? '✓' : '✕'}
            </span>
          ))}
        </div>
      )}
      <div className="metrics">
        <div>
          <span className="soft small">{tr('Current streak', 'Chuỗi hiện tại', 'Aktuelle Serie')}</span>
          <b>{daysText(rep.currentStreak)}</b>
        </div>
        <div>
          <span className="soft small">{tr('Best streak', 'Chuỗi dài nhất', 'Beste Serie')}</span>
          <b>{daysText(rep.bestStreak)}</b>
        </div>
        <div>
          <span className="soft small">{tr('Average', 'Trung bình', 'Durchschnitt')}</span>
          <b>{fmtMin(rep.average)}</b>
        </div>
      </div>
    </section>
  );
}

const PRESETS = [15, 30, 60, 90, 120, 180, 300];

export function GoalEditor({ ix, initial, isNew, lockApp, onClose }: { ix: DayIndex; initial: Goal; isNew: boolean; lockApp?: boolean; onClose: () => void }) {
  const { saveGoal, deleteGoal, goals } = useStore();
  const al = useAlias();
  const [app, setApp] = useState(initial.app);
  const [kind, setKind] = useState<GoalKind>(initial.kind);
  const [minutes, setMinutes] = useState(initial.minutes);
  const [confirm, setConfirm] = useState(false);
  const name = app.trim();
  const fixed = lockApp || !isNew;
  const q = name.toLowerCase();
  const matches = fixed ? [] : ix.apps.filter((a) => a !== name && (!q || a.toLowerCase().includes(q) || al(a).toLowerCase().includes(q))).slice(0, 8);
  const preview = ix.apps.includes(name) ? report({ app: name, kind, minutes, createdAt: 0 }, ix, lastDays(ix, 28, today())) : null;
  const exists = goals.some((g) => g.app === name);
  const save = () => {
    if (!name) return;
    const old = goals.find((g) => g.app === name);
    saveGoal({ app: name, kind, minutes, createdAt: old?.createdAt ?? Date.now() });
    onClose();
  };
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={isNew ? tr('New goal', 'Mục tiêu mới', 'Neues Ziel') : tr('Edit goal', 'Sửa mục tiêu', 'Ziel bearbeiten')} onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-bar">
          <button className="link" onClick={onClose}>
            {tr('Cancel', 'Huỷ', 'Abbrechen')}
          </button>
          <b>{isNew ? tr('New goal', 'Mục tiêu mới', 'Neues Ziel') : tr('Edit goal', 'Sửa mục tiêu', 'Ziel bearbeiten')}</b>
          <button className="link strong" id="goalSave" disabled={!name} onClick={save}>
            {tr('Save', 'Lưu', 'Sichern')}
          </button>
        </div>

        <h3 className="mini-title">{tr('App or website', 'App hoặc trang web', 'App oder Website')}</h3>
        {fixed ? (
          <div className="fixed-app">
            <AppIcon name={name} /> <b>{al(name)}</b>
          </div>
        ) : (
          <>
            <input
              className="field"
              id="goalApp"
              placeholder={tr('Name, e.g. Facebook', 'Tên, ví dụ Facebook', 'Name, z. B. Facebook')}
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              value={app}
              onChange={(e) => setApp(e.target.value)}
            />
            {matches.length > 0 && (
              <div className="match-list">
                {matches.map((a) => (
                  <button key={a} className="match" onClick={() => setApp(a)}>
                    <AppIcon name={a} />
                    <span>{al(a)}</span>
                  </button>
                ))}
              </div>
            )}
            {exists && <p className="hint">{tr('This app already has a goal; saving replaces it.', 'App này đã có mục tiêu, lưu sẽ thay mục tiêu cũ.', 'Diese App hat schon ein Ziel; Sichern ersetzt es.')}</p>}
          </>
        )}

        <h3 className="mini-title">{tr('Type', 'Loại', 'Art')}</h3>
        <div className="seg" role="group">
          {(['limit', 'target'] as GoalKind[]).map((k) => (
            <button key={k} data-kind={k} className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {kindIcon(k)} {kindTitle(k)}
            </button>
          ))}
        </div>
        <p className="hint">{kindExplain(kind)}</p>

        <h3 className="mini-title">{tr('Daily time', 'Thời gian mỗi ngày', 'Zeit pro Tag')}</h3>
        <div className="stepper">
          <button className="pn-btn" aria-label="−5" onClick={() => setMinutes(Math.max(5, minutes - 5))}>
            −
          </button>
          <b className="stepper-val">{fmtMin(minutes)}</b>
          <button className="pn-btn" aria-label="+5" onClick={() => setMinutes(Math.min(720, minutes + 5))}>
            +
          </button>
        </div>
        <div className="chips">
          {PRESETS.map((m) => (
            <button key={m} className={`chip${minutes === m ? ' on' : ''}`} onClick={() => setMinutes(m)}>
              {fmtShort(m)}
            </button>
          ))}
        </div>

        {preview && preview.days.length > 0 && (
          <>
            <h3 className="mini-title">{tr('Last 28 days', '28 ngày qua', 'Letzte 28 Tage')}</h3>
            <div className="metrics">
              <div>
                <span className="soft small">{tr('Average use', 'Dùng trung bình', 'Durchschnittliche Nutzung')}</span>
                <b>{fmtMin(preview.average)}</b>
              </div>
              <div>
                <span className="soft small">{tr('Days you would have met it', 'Số ngày lẽ ra đã đạt', 'Tage, an denen du es geschafft hättest')}</span>
                <b>
                  {num(preview.passed)}/{num(preview.days.length)}
                </b>
              </div>
            </div>
          </>
        )}

        {!isNew && (
          <button
            className="btn danger"
            id="goalDelete"
            onClick={() => {
              if (!confirm) return setConfirm(true);
              deleteGoal(initial.app);
              onClose();
            }}
          >
            {confirm ? tr('Tap again to delete', 'Chạm lần nữa để xoá', 'Zum Löschen erneut tippen') : tr('Delete goal', 'Xoá mục tiêu', 'Ziel löschen')}
          </button>
        )}
      </div>
    </div>
  );
}
