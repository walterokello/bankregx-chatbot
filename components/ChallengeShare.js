import { useState } from 'react';
import { downloadCard, shareContent } from '../lib/challengeSharing';
import s from '../styles/Challenge.module.css';

export default function ChallengeShare({ question, score, practice, record }) {
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState('');
  const { date, title } = question;
  const { url, text, linkedin, post } = shareContent(date, title, score, practice);

  async function copy(value, event, note) {
    try {
      await navigator.clipboard.writeText(value);
      setManual('');
      setStatus(note);
      record(event);
    } catch {
      setManual(value);
      setStatus('Select and copy the text below.');
    }
  }

  async function share() {
    if (!navigator.share) return copy(text + ' ' + url, 'challenge_share_copied', 'Score and link copied.');
    try {
      await navigator.share({ text, url });
      record('challenge_shared');
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('Use Copy challenge link instead.');
    }
  }

  return <section className={s.sharing} aria-label="Share your result">
    <a className={s.linkedin} href={linkedin} target="_blank" rel="noopener noreferrer"
      onClick={() => record('challenge_linkedin_clicked')}>Share my score on LinkedIn ↗</a>
    <p>LinkedIn opens with the challenge link. Copy the suggested post first to include your score.</p>
    <details>
      <summary>Preview suggested post</summary>
      <p>{post}</p>
    </details>
    <div className={s.actions}>
      <button onClick={() => copy(post, 'challenge_post_copied', 'Post copied. Paste it into LinkedIn.')}>Copy LinkedIn post</button>
      <button onClick={() => {
        try {
          downloadCard(date, title, score, practice);
          record('challenge_card_download');
          setStatus('Attach the downloaded PNG to your post.');
        } catch { setStatus('Unable to generate the scorecard. Try copying the post instead.'); }
      }}>Download scorecard</button>
      <button onClick={() => copy(url, 'challenge_link_copied', 'Challenge link copied.')}>Copy challenge link</button>
      <button onClick={share}>Share my score</button>
    </div>
    <p role="status">{status}</p>
    {manual && <textarea aria-label="Copy manually" readOnly value={manual} onFocus={e => e.target.select()} />}
  </section>;
}
