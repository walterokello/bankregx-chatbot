import { useRouter } from 'next/router';
import ChallengeShare from '../components/ChallengeShare';
import { participation } from '../lib/challengeSharing';
import { memberAuth } from '../lib/firebaseClientAuth';
import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import MembershipPanel, { useMembership } from '../components/MembershipPanel';
import { memberHeaders } from '../lib/firebaseClientAuth';
import { track } from '../lib/activity';
import { elements, ratings, progress } from '../lib/challenge';
import s from '../styles/Challenge.module.css';


const hints = ['Ownership', 'Activity and coverage', 'Risk objective', 'Systems and population', 'Timing and frequency', 'Execution and evidence'];

async function send(action, data = {}) {
  const headers = await memberHeaders();
  const response = await fetch('/api/challenge', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, action }),
  });
  if (!response.ok) throw Error('Challenge unavailable');
  const payload = await response.json();
  if (action === 'list') payload.participant = participation(headers, headers.Authorization && memberAuth().currentUser);
  return payload;
}

function remember(key, value) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch { /* Participation still works without browser storage. */ }
}

export default function Challenge() {
  const membership = useMembership();
  const router = useRouter();
  const date = router.query.date || '';
  const [view, setView] = useState(null);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const user = membership.user?.uid;
  const verified = membership.user?.emailVerified;
  useEffect(() => {
    if (!router.isReady) return;
    let active = true;
    setFailed(false);
    send('list', { date }).then(data => {
      if (active) setView({ ...data, requested: date, user });
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [date, user, verified, refresh, router.isReady]);
  if (failed) return <main className={s.page}><article className={s.panel}>Unable to load challenges. <button onClick={() => setRefresh(refresh + 1)}>Retry</button></article></main>;
  if (!view || view.requested !== date) return <main className={s.page}>Loading challenges…</main>;
  const stats = progress(view.list, view.today);
  return <>
    {view.question ? <Round key={view.question.date} membership={membership} participant={view.participant} question={view.question} onSave={() => setRefresh(n => n + 1)} /> :
      <div className={s.page}><article className={s.panel}>
        <Link href="/">← BankRegX</Link>
        <h1>Test your judgement</h1>
        {!view.list.length ? <p>First challenge · {view.next} at 08:00 London time. New challenges Monday to Friday.</p> :
          view.list.some(item => item.date === date) ? <>
            <p>Join for free to practise previous challenges and track your results.</p>
            <MembershipPanel membership={membership} expanded signupSource="challenge_library" />
          </> : <p>This challenge is unavailable.</p>}
      </article></div>}
    <aside className={s.library}>
      <article className={s.panel}>
        <h2>Challenge Library</h2>
        <p>New Daily Challenges Monday - Friday.</p>
        {verified ? <p>{stats.count} completed · {stats.average}% average · {stats.streak} on-time streak</p> :
          <p>Join free to unlock the Challenge Library.</p>}
        {view.list.map(item => <Link className={s.row} key={item.date} href={'/challenge?date=' + item.date}>
          <strong>{item.title}</strong> {item.date} · {item.score != null ? item.score + '% · Review' :
            item.date === view.current ? 'Latest' : verified ? 'Take challenge' : 'Members'}
        </Link>)}
        {view.next && <p>Next release · {view.next}</p>}
      </article>
    </aside>
  </>;
}

function Round({ membership, participant, question, onSave }) {
  const key = 'bankregx.challenge.' + question.date;
  const request = (action, data) => send(action, { ...data, date: question.date });
  const [practice, setPractice] = useState(false);
  const uid = membership.user?.uid;
  const verified = Boolean(uid && membership.user.emailVerified);
  const [attempt, setAttempt] = useState(null);
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [join, setJoin] = useState(false);
  const [saved, setSaved] = useState(false);
  const [retry, setRetry] = useState(0);
  const [sync, setSync] = useState('');
  const [details, setDetails] = useState(false);
  const heading = useRef(null);
  function record(event) {
    track(event, {
      participant_status: participant,
      challenge_date: question.date,
      attempt_type: practice ? 'practice' : 'standard',
    });
  }
  const result = attempt?.rows;
  const score = attempt?.score;

  useEffect(() => {
    record('challenge_viewed');
    try {
      const pending = JSON.parse(sessionStorage.getItem(key));
      if (ratings.includes(pending?.rating) && pending.ticket) {
        setAttempt(pending);
        setJoin(Boolean(pending.join));
      }
    } catch { remember(key, null); }
  }, []);

  // Restore previews for results already open when sharing was upgraded.
  useEffect(() => {
    if (!result || attempt.code || verified) return;
    let active = true;
    const { rating, ticket, selected } = attempt;
    request('grade', { rating, ticket, selected }).then(next => {
      if (active && next.code) setAttempt({ ...attempt, code: next.code });
    }).catch(() => { /* Keep the original result and sharing fallback. */ });
    return () => { active = false; };
  }, [attempt, result, verified]);

  useEffect(() => {
    if (practice || !verified || saved || (attempt && !result)) return;
    let active = true;
    const action = result ? 'save' : 'history';
    setSync(action);
    const data = result ? { rating: attempt.rating, ticket: attempt.ticket, selected: attempt.selected } : {};
    request(action, data).then(({ result: savedResult }) => {
      if (!active) return;
      if (savedResult) {
        if (action === 'save') onSave();
        setAttempt(savedResult);
        setSaved(true);
        setJoin(false);
        remember(key, null);
        if (action === 'history') record('challenge_returned');
      }
      setSync('');
    }).catch(() => { if (active) setSync('error'); });
    return () => { active = false; };
  }, [verified, uid, saved, attempt, result, retry, practice]);

  useEffect(() => {
    if (attempt) heading.current?.focus();
  }, [attempt?.rating, score]);

  async function answer(rating) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const next = rating ? await request('lock', { rating }) :
        await request('grade', { rating: attempt.rating, ticket: attempt.ticket, selected, practice });
      if (!practice) remember(key, next);
      setAttempt(next);
      record(rating ? 'challenge_started' : 'challenge_submitted');
      if (!rating) record('challenge_result_viewed');
    } catch { setMessage('Could not submit your answer. Please try again.'); }
    finally { setBusy(false); }
  }

  return <main className={s.page}>
    <Head><title>BankRegX Knowledge Challenge</title></Head>
    <article className={s.panel}>
      <header><Link href="/">← BankRegX</Link><span>{question.date} · {practice ? 'PRACTICE' : 'KNOWLEDGE CHALLENGE'}</span></header>
      {!result ? <>
        <h1>{question.title}</h1>
        <p>{question.scenario}</p>
        <section className={s.control}><strong>The control</strong><p>{question.control}</p></section>
        {!attempt ? <>
          <h2>1 / 2 · How would you rate the control design?</h2>
          <p>Your first choice locks in your rating. A match earns 40 points.</p>
          <div className={s.grid}>{ratings.map(rating =>
            <button key={rating} disabled={busy || sync === 'history'} onClick={() => answer(rating)}>{rating}</button>)}</div>
        </> : <>
          <h2 tabIndex={-1} ref={heading}>{attempt.points ? 'You matched BankRegX!' : 'Your rating differs from BankRegX'} · {attempt.points}/40</h2>
          <p>You chose <strong>{attempt.rating}</strong> · BankRegX rated it <strong>{attempt.benchmark}</strong></p>
          <h2>2 / 2 · Which elements are deficient?</h2>
          <p>Select all that apply. Count omissions as gaps. Each correct selection or exclusion earns 10 points.</p>
          <div className={s.grid}>{elements.map((name, i) =>
            <label key={name}><input type="checkbox" checked={selected.includes(name)} disabled={busy}
              onChange={e => setSelected(e.target.checked ? [...selected, name] : selected.filter(x => x !== name))} />
              <span><strong>{name}</strong> · {hints[i]}</span></label>)}</div>
          <button disabled={busy} className={s.primary} onClick={() => answer()}>{selected.length ? 'See my score' : 'No gaps · See my score'}</button>
        </>}
      </> : <>
        <div className={s.summary}>
          <span>YOUR SCORE</span>
          <h1 tabIndex={-1} ref={heading}>{score}%</h1>
          <h2>{score === 100 ? 'Perfect alignment' : score >= 90 ? 'Excellent judgement' : score >= 80 ? 'Strong judgement' : score >= 70 ? 'Good judgement' : 'Challenge complete'}</h2>
          <p>Rating <strong>{attempt.points}/40</strong> · Control elements <strong>{score - attempt.points}/60</strong></p>
          {practice && <p>Practice only. Your first score is unchanged.</p>}
          {saved && <button className={s.share} onClick={() => {
            setPractice(true); setSaved(false); setAttempt(null); setDetails(false); setSelected([]); setMessage('');
          }}>Practise again</button>}
          {saved && <p>Your first result is saved. Return here to review it.</p>}
          {verified && !saved && !practice && sync !== 'error' && <p role="status">Saving your score…</p>}
          <div className={s.actions}>
            {saved ? <Link className={s.primary} href="/">Save &amp; exit</Link> :
              !verified && !join && <button className={s.primary} onClick={() => {
                remember(key, { ...attempt, join: true });
                setJoin(true);
                record('challenge_signup_clicked');
              }}>{uid ? 'Verify email to save' : 'Join for free & save score'}</button>}
            <button aria-expanded={details} onClick={() => setDetails(!details)}>{details ? 'Hide rationale' : 'View rationale'}</button>
          </div>
          {!saved && <Link href="/" onClick={() => remember(key, null)}>{practice ? 'Exit practice' : 'Exit without saving'}</Link>}
          <ChallengeShare code={attempt.code} question={question} score={score} practice={practice} record={record} />
        </div>
        {join && !verified && <><p>Keep this tab open during email verification. Your first saved score counts.</p>
          <MembershipPanel membership={membership} expanded signupSource="challenge_result" /></>}
        {details && <section>
          <h2>Why this rating?</h2><strong>BankRegX · {attempt.benchmark}</strong>
          <p>Your rating was {attempt.rating}. {attempt.summary}</p>
          {result.map(row => <div className={s.row} key={row.name}>
            <strong>{row.name} · {row.deficient ? 'Deficient' : 'Adequate'}</strong>
            <span>{row.correct ? 'Match +10' : 'Missed · 0'}</span>
            <p>{row.reason}</p>
          </div>)}
          <h2>Recommended follow-up</h2>
          <p>{attempt.improve}</p>
        </section>}
      </>}
      {sync === 'error' && <p role="alert">Could not confirm your saved score. <button onClick={() => setRetry(retry + 1)}>Retry</button></p>}
      <p role="status">{message}</p>
    </article>
  </main>;
}
