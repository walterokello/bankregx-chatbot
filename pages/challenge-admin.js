import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ratings, elements } from '../lib/challenge';
import s from '../styles/Challenge.module.css';

const blank = { date:'', title:'', scenario:'', control:'', benchmark:ratings[0],
  reasons:elements.map(() => ''), gaps:[], summary:'', improve:'' };

async function api(url, body) {
  const res = await fetch('/api/admin/' + url, body ? {
    method:'POST', headers:{ 'Content-Type':'application/json' }, body:JSON.stringify(body),
  } : {});
  if (!res.ok) throw Error(res.status === 409 ? 'A date is already scheduled. Edit it separately.' :
    res.status === 400 ? 'Check weekday dates and complete all fields.' :
    res.status === 401 ? 'Sign in with the admin key.' : 'Could not access the calendar. Please retry.');
  return res.json();
}

export default function Manager() {
  const [data,setData] = useState(null);
  const [note,setNote] = useState('');
  const [q,setQ] = useState(blank);
  const [edit,setEdit] = useState('');
  const [batch,setBatch] = useState([]);
  const [preview,setPreview] = useState(false);
  const change = patch => setQ({ ...q, ...patch });
  async function load(date = '') {
    try { setData(await api('challenges?date=' + date)); }
    catch (e) { setNote(e.message); }
  }
  useEffect(() => { load(); }, []);
  function open(item, id = '') {
    setQ(item); setEdit(id); setBatch([]); setPreview(false); setNote('');
    load(id);
  }
  async function save() {
    try {
      await api('challenges', { items:batch.length ? batch : [q], edit });
      open(blank);
      setNote('Calendar saved.');
    } catch (e) { setNote(e.message); }
  }
  const stat = data?.stats[edit];
  return <main className={s.page}><article className={s.panel}>
    <Link href="/admin">← Governance</Link>
    <h1>Challenge management</h1>
    {!data ? <form onSubmit={async e => {
      e.preventDefault();
      try {
        await api('login', { adminKey:e.target.keyInput.value });
        setNote(''); await load();
      } catch (error) { setNote(error.message); }
    }}>
      <label>Admin key <input name="keyInput" type="password" required /></label>
      <button>Sign in</button>
    </form> : <>
      <p>Weekdays at 08:00 London time. Published challenges are locked to preserve scores.</p>
      <div className={s.grid}>
        {data.items.map(item => <button key={item.date} onClick={() => open(item,item.date)}>{item.date} · {item.title}</button>)}
        <button onClick={() => open(blank)}>+ New challenge</button>
      </div>
      <label>Import scheduled JSON
        <input type="file" accept=".json" onChange={async e => {
          try {
            const rows = JSON.parse(await e.target.files[0].text());
            if (!Array.isArray(rows) || !rows.length || !rows.every(row =>
              row && Array.isArray(row.reasons) && Array.isArray(row.gaps) &&
              ['title','scenario','control','benchmark','date','summary','improve'].every(k => typeof row[k] === 'string') &&
              [...row.reasons,...row.gaps].every(x => typeof x === 'string'))) throw Error();
            setBatch(rows); setEdit(''); setPreview(true); setNote('');
          } catch { setNote('Choose a valid challenge JSON file.'); }
          e.target.value = '';
        }} />
      </label>
      {stat && <p>Members · {stat.starts} started · {stat.count} completed · {stat.starts ? Math.round(stat.count/stat.starts*100)+'%' : '—'} completion · {stat.average == null ? '—' : Math.round(stat.average)+'%'} average</p>}
      {!batch.length && <fieldset className={s.editor} disabled={!!edit && edit <= data.today}>
        <legend>{edit || 'New challenge'}</legend>
        <label>Release date<input type="date" disabled={!!edit} value={q.date} onChange={e => change({date:e.target.value})}/></label>
        {['title','scenario','control','summary','improve'].map(k =>
          <label key={k}>{k}<textarea value={q[k]} onChange={e => change({[k]:e.target.value})}/></label>)}
        <label>Rating<select value={q.benchmark} onChange={e => change({benchmark:e.target.value})}>
          {ratings.map(r => <option key={r}>{r}</option>)}</select></label>
        {elements.map((name,i) => <div key={name}><label>
          <input type="checkbox" checked={q.gaps.includes(name)} onChange={e =>
            change({ gaps:e.target.checked ? [...q.gaps,name] : q.gaps.filter(n => n !== name) })}/>
          {name} deficient</label>
          <textarea aria-label={name + ' rationale'} value={q.reasons[i]} onChange={e =>
            change({reasons:q.reasons.map((v,j) => i === j ? e.target.value : v)})}/></div>)}
      </fieldset>}
      {!batch.length && <button onClick={() => setPreview(!preview)}>Toggle preview</button>}
      {preview && (batch.length ? batch : [q]).map(row => <section key={row.date}>
        <h2>{row.title} · {row.date}</h2><p>{row.scenario}</p>
        <div className={s.control}>{row.control}</div>
        <p>How would you rate the control design?</p>
        <div className={s.grid}>{ratings.map(r => <button disabled key={r}>{r}</button>)}</div>
        <details><summary>Review answer · {row.benchmark}</summary>
          <p>{row.summary}</p>
          {elements.map((name,i) => <p key={name}>{name} · {row.gaps.includes(name) ? 'Gap' : 'Adequate'} · {row.reasons[i]}</p>)}
          <p>{row.improve}</p>
        </details>
      </section>)}
      {(!edit || edit > data.today) && <button className={s.primary} onClick={save}>
        {batch.length ? 'Schedule ' + batch.length + ' challenges' : 'Save schedule'}</button>}
      <button onClick={async () => { await api('logout',{}); location.reload(); }}>Sign out</button>
    </>}
    <p role="status">{note}</p>
  </article></main>;
}
