import Head from 'next/head';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import MembershipPanel, { useMembership } from '../components/MembershipPanel';
import { memberHeaders } from '../lib/firebaseClientAuth';
import { track } from '../lib/activity';
import { elements, ratings } from '../lib/challenge';
import s from '../styles/Challenge.module.css';

const key = 'bankregx.payments.v1';
const hints = ['Ownership', 'Activity and coverage', 'Risk objective', 'Systems and population', 'Timing and frequency', 'Execution and evidence'];

async function request(action, data = {}) {
  const headers = ['history', 'save'].includes(action) ? await memberHeaders() : {};
  const response = await fetch('/api/challenge', {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, action }),
  });
  if (!response.ok) throw Error('Challenge unavailable');
  return response.json();
}

function remember(value) {
  try {
    if (value) sessionStorage.setItem(key, JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch { /* Participation still works without browser storage. */ }
}

export default function Challenge() {
  const membership = useMembership();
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
  const result = attempt?.rows;
  const score = attempt?.score;

  useEffect(() => {
    track('challenge_viewed');
    try {
      const pending = JSON.parse(sessionStorage.getItem(key));
      if (ratings.includes(pending?.rating) && pending.ticket) {
        setAttempt(pending);
        setJoin(Boolean(pending.join));
      }
    } catch { remember(null); }
  }, []);

  useEffect(() => {
    if (!verified || saved || (attempt && !result)) return;
    let active = true;
    const action = result ? 'save' : 'history';
    setSync(action);
    const data = result ? { rating: attempt.rating, ticket: attempt.ticket, selected: attempt.selected } : {};
    request(action, data).then(({ result: record }) => {
      if (!active) return;
      if (record) {
        setAttempt(record);
        setSaved(true);
        setJoin(false);
        remember(null);
        if (action === 'history') track('challenge_returned');
      }
      setSync('');
    }).catch(() => { if (active) setSync('error'); });
    return () => { active = false; };
  }, [verified, uid, saved, attempt, result, retry]);

  useEffect(() => {
    if (attempt) heading.current?.focus();
  }, [attempt?.rating, score]);

  async function answer(rating) {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      const next = rating ? await request('lock', { rating }) :
        await request('grade', { rating: attempt.rating, ticket: attempt.ticket, selected });
      remember(next);
      setAttempt(next);
      track(rating ? 'challenge_started' : 'challenge_submitted');
      if (!rating) track('challenge_result_viewed');
    } catch { setMessage('Could not submit your answer. Please try again.'); }
    finally { setBusy(false); }
  }

  async function share() {
    const text = 'I scored ' + score + '% on the BankRegX payment control challenge. How would you rate it?';
    try {
      const url = location.origin + '/challenge';
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(text + ' ' + url);
        setMessage('Score and challenge link copied.');
      }
      track('challenge_shared');
    } catch (error) {
      if (error.name !== 'AbortError') setMessage('Share this challenge using the page address.');
    }
  }

  return <main className={s.page}>
    <Head><title>Supplier payments | BankRegX Challenge</title></Head>
    <article className={s.panel}>
      <header><Link href="/">← BankRegX</Link><span>DAY 01 · PAYMENTS</span></header>
      {!result ? <>
        <h1>Supplier payment authorisation</h1>
        <p>A UK retail bank processes 4,000 supplier payments each month, ranging from £500 to £2 million. Unauthorised or fraudulent payments could cause financial loss.</p>
        <section className={s.control}>
          <strong>The control</strong>
          <p>All supplier payments exceeding £50,000 require approval by a Finance Manager in the bank’s payments system before release. The system prevents the initiator from approving their own payment.</p>
          At month end, the Head of Finance reviews a sample of 20 payments below £50,000 for appropriate supporting documents. Exceptions are investigated and documented.
        </section>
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
          {saved && <p>Your first result is saved. Return here to review it.</p>}
          {verified && !saved && sync !== 'error' && <p role="status">Saving your score…</p>}
          <div className={s.actions}>
            {saved ? <Link className={s.primary} href="/">Save &amp; exit</Link> :
              !verified && !join && <button className={s.primary} onClick={() => {
                remember({ ...attempt, join: true });
                setJoin(true);
                track('challenge_signup_clicked');
              }}>{uid ? 'Verify email to save' : 'Join for free & save score'}</button>}
            <button aria-expanded={details} onClick={() => setDetails(!details)}>{details ? 'Hide rationale' : 'View rationale'}</button>
          </div>
          {!saved && <Link href="/" onClick={() => remember(null)}>Exit without saving</Link>}
          <button className={s.share} onClick={share}>Share my score ↗</button>
        </div>
        {join && !verified && <><p>Keep this tab open during email verification. Your first saved score counts.</p>
          <MembershipPanel membership={membership} expanded /></>}
        {details && <section>
          <h2>BankRegX · {attempt.benchmark}</h2>
          <p>Your rating was {attempt.rating}. Four material gaps leave the bank exposed despite independent approval of larger payments.</p>
          {result.map(row => <div className={s.row} key={row.name}>
            <strong>{row.name} · {row.deficient ? 'Deficient' : 'Adequate'}</strong>
            <span>{row.correct ? 'Match +10' : 'Missed · 0'}</span>
            <p>{row.reason}</p>
          </div>)}
          <h2>How to improve the control</h2>
          <p>Include £50,000 in the approval rule, flag split payments before release and define the checks approvers must evidence. Review exceptions daily against a complete system extract with documented sampling and escalation rules.</p>
        </section>}
      </>}
      {sync === 'error' && <p role="alert">Could not confirm your saved score. <button onClick={() => setRetry(retry + 1)}>Retry</button></p>}
      <p role="status">{message}</p>
    </article>
  </main>;
}
