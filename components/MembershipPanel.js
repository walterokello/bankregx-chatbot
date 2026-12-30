import { track, authFailure } from '../lib/activity';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword,
  onIdTokenChanged, sendEmailVerification, signOut, sendPasswordResetEmail } from 'firebase/auth';
import { memberAuth, memberHeaders } from '../lib/firebaseClientAuth';
import { readMembershipResponse } from '../lib/membershipResponse';

export function useMembership() {
  const [user, setUser] = useState(null);
  const [usage, setUsage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    try {
      const headers = await memberHeaders();
      const response = await fetch('/api/membership/status', { headers, cache: 'no-store' });
      const data = await readMembershipResponse(response);
      if (current === generation.current) { setUsage(data); setError(''); }
    } catch (failure) {
      if (failure.code === 'MEMBERSHIP_RESPONSE_UNAVAILABLE') {
        console.warn('Membership endpoint returned an unexpected response', { status: failure.status, contentType: failure.contentType });
      }
      if (current === generation.current) { setUsage(null); setError(failure.message); }
    } finally { if (current === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    let unsubscribe;
    const requests = generation;
    try { unsubscribe = onIdTokenChanged(memberAuth(), account => { setUser(account); refresh(); }); }
    catch { refresh(); }
    const onFocus = () => refresh();
    window.addEventListener('focus', onFocus);
    return () => { unsubscribe?.(); requests.current++; window.removeEventListener('focus', onFocus); };
  }, [refresh]);
  return { user, usage, loading, error, refresh, headers: memberHeaders };
}

function friendlyError(error) {
  const messages = {
    'auth/email-already-in-use': 'An account already uses that email. Sign in or reset your password.',
    'auth/invalid-credential': 'Check your email and password and try again.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/weak-password': 'Please choose a stronger password.',
    'auth/too-many-requests': 'Too many attempts. Please wait and try again.',
    'auth/operation-not-allowed': 'Registration is not enabled yet. Please contact contact@bankregx.com.',
    'auth/network-request-failed': 'Unable to connect. Check your connection and try again.',
  };
  return messages[error.code] || (error.code ? 'Unable to complete that action. Please try again.' : error.message);
}

export default function MembershipPanel({ membership, expanded = false, signupSource }) {
  const { user, usage, loading, error, refresh } = membership;
  const [mode, setMode] = useState('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const started = useRef(false);
  const limitShown = useRef(false);
  const exhausted = usage?.remaining === 0;
  useEffect(() => {
    if (!usage) return;
    if (exhausted && !limitShown.current) track('allowance_reached');
    limitShown.current = exhausted;
  }, [usage, exhausted]);

  function startSignup() {
    if (mode === 'signup' && !started.current) {
      started.current = true;
      track('signup_started');
    }
  }

  async function act(action) {
    setBusy(true); setMessage('');
    try { await action(); }
    catch (failure) { setMessage(friendlyError(failure)); }
    finally { setBusy(false); }
  }
  async function submit(event) {
    event.preventDefault();
    await act(async () => {
      const signup = mode === 'signup';
      if (signup) {
        startSignup();
        track('signup_submitted');
      }
      let account;
      try {
        const authenticate = signup ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
        account = await authenticate(memberAuth(), email.trim(), password);
      } catch (failure) {
        authFailure(signup ? 'signup_failed' : 'login_failed', failure);
        throw failure;
      }
      track(signup ? 'sign_up' : 'login', {
        method: 'email',
        ...(signup && signupSource ? { signup_source: signupSource } : {}),
      });
      started.current = false;
      if (signup) {
        try {
          await sendEmailVerification(account.user);
          setMessage('Account created. Check your email, verify your address, then select “I have verified my email”.');
        } catch (failure) {
          authFailure('verification_email_failed', failure);
          setMessage('Account created. We could not send the email. Select “Resend verification email” to try again.');
        }
      }
      setPassword('');
      await refresh();
    });
  }
  return <aside id="membership" className="membership" aria-label="Membership and monthly allowance">
    <div className="summary">
      <div>
        <strong>{usage?.plan === 'member' ? 'Free membership' : 'Try BankRegX for free'}</strong>
        <p aria-live="polite">{usage ? `${usage.remaining} of ${usage.limit} assessments remaining this month.` : loading ? 'Checking your allowance…' : error}</p>
        {usage && <small>Resets {new Date(usage.resetsAt).toLocaleDateString('en-GB', {day:'numeric', month:'long', timeZone:'UTC'})}</small>}
      </div>
      {user && <button disabled={busy} onClick={() => act(async () => { await signOut(memberAuth()); await refresh(); })}>Sign out</button>}
    </div>
    {!usage && !loading && <button onClick={refresh}>Retry allowance check</button>}
    {exhausted && <p role="status">{usage.plan === 'member'
      ? 'You have used your five assessments. Come back after your monthly allowance resets.'
      : 'You have used your visitor assessment. Join for free to get five assessments per month.'}</p>}
    {user ? <div>
      <p>Signed in as {user.email}</p>
      {usage?.plan !== 'member' && <>
        <p>Verify your email to unlock five assessments per month.</p>
        <button disabled={busy} onClick={() => act(async () => {
          const previouslyVerified = user.emailVerified;
          await user.reload();
          if (!previouslyVerified && user.emailVerified) track('email_verified'); await user.getIdToken(true); await refresh();
          setMessage(user.emailVerified ? 'Email verified.' : 'Your email is not verified yet. Check your inbox.');
        })}>I have verified my email</button>
        <button disabled={busy} onClick={() => act(async () => { await sendEmailVerification(user); setMessage('Verification email sent. Check your inbox.'); })}>Resend verification email</button>
      </>}
    </div> : <details onToggle={event => {
      if (event.currentTarget.open && mode === 'signup') track('signup_form_opened');
    }} open={expanded || exhausted || undefined}>
      <summary>{mode === 'signup' ? 'Join for free' : 'Sign in'}</summary>
      <p>BankRegX is free. Visitors get one assessment per month. Members get five.</p>
      <form onSubmit={submit} onInput={startSignup} onInvalid={event => {
        // Browsers dispatch one invalid event per field. Count only the first.
        if (mode !== 'signup' || event.target !== event.currentTarget.querySelector('input:invalid')) return;
        startSignup();
        track('signup_validation_failed', {
          failure_reason: event.target.type === 'email' ? 'email' : 'password',
        });
      }}>
        <label htmlFor="member-email">Email address</label>
        <input id="member-email" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        <label htmlFor="member-password">Password</label>
        <input id="member-password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} minLength={mode === 'signup' ? 12 : undefined} required value={password} onChange={e => setPassword(e.target.value)} />
        {mode === 'signup' && <small>Use at least 12 characters. Verify your email to activate membership.</small>}
        <button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create free account' : 'Sign in'}</button>
      </form>
      <button disabled={busy} onClick={() => { if (mode === 'signin') track('signup_form_opened');
        started.current = false;
        setMode(mode === 'signup' ? 'signin' : 'signup'); setMessage(''); }}>{mode === 'signup' ? 'Already a member? Sign in' : 'Create a free account'}</button>
      <button disabled={busy || !email.trim()} onClick={() => act(async () => { await sendPasswordResetEmail(memberAuth(), email.trim()); setMessage('If an account exists for that email, you will receive a password reset link.'); })}>Reset password</button>
      <p><Link href="/security-governance">Security &amp; Governance</Link></p>
    </details>}
    {message && <p role="status">{message}</p>}
    <style jsx>{`
      .membership { padding: 20px 24px; margin: 22px auto; width: calc(100% - 56px); max-width: 1064px; box-sizing: border-box; border: 1px solid #31514f; border-radius: 18px; background: #10292bd9; color: #e6f6f3; line-height: 1.5; }
      .summary { display: flex; justify-content: space-between; gap: 16px; align-items: start; }
      p { margin: 5px 0; font-size: 14px; } small { display: block; color: #b5cfcb; font-size: 12px; }
      summary { cursor: pointer; font-weight: 700; padding: 12px 0 2px; color: #7ce7d2; font-size: 14px; }
      details[open] summary { padding-bottom: 12px; }
      form { display: grid; gap: 10px; max-width: 430px; }
      input { font: inherit; padding: 12px; border-radius: 8px; border: 1px solid #83a6a0; color: #10292b; background: white; width: 100%; box-sizing: border-box; }
      button { font: inherit; cursor: pointer; padding: 10px 16px; margin: 8px 8px 0 0; border: 1px solid #60968d; border-radius: 9px; color: #dffff8; background: #18423c; }
      button:disabled { opacity: .5; cursor: default; }
      button:focus-visible, input:focus-visible, summary:focus-visible { outline: 3px solid #67e8d2; outline-offset: 3px; }
      @media (max-width: 700px) { .membership { width: calc(100% - 36px); margin: 16px auto; padding: 18px; } .summary { flex-wrap: wrap; } }
    `}</style>
  </aside>;
}
