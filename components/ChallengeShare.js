import { useState } from 'react';
import { downloadCard, shareContent, cardFile } from '../lib/challengeSharing';
import s from '../styles/Challenge.module.css';

export default function ChallengeShare({ question, score, practice, code, record }) {
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState('');
  const { date, title } = question;
  const { url, linkedin, post } = shareContent(date, title, score, practice, code);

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

  function download() {
    try {
      downloadCard(date, title, score, practice);
      record('challenge_card_download');
      setStatus('Scorecard downloaded.');
    } catch { setStatus('Unable to generate the scorecard. Try copying the post instead.'); }
  }

  async function shareCard() {
    setStatus('');
    setManual('');
    record('challenge_linkedin_clicked');
    if (navigator.share && navigator.canShare) {
      try {
        const payload = { files: [cardFile(date, title, score, practice)], text: post };
        if (navigator.canShare(payload)) {
          await navigator.share(payload);
          record('challenge_image_shared');
          return;
        }
      } catch (error) {
        if (error.name === 'AbortError') return;
        setStatus('Unable to share. Download the scorecard and copy the post instead.');
        return;
      }
    }
    window.open(linkedin, '_blank', 'noopener,noreferrer');
  }

  return <section className={s.sharing} aria-label="Share your result">
    <button className={s.linkedin} onClick={shareCard}>Share my score on LinkedIn</button>
    <button onClick={() => copy(post, 'challenge_post_copied', 'Post copied.')}>Copy LinkedIn post</button>
    <button onClick={download}>Download scorecard</button>
    <button onClick={() => copy(url, 'challenge_link_copied', 'Challenge link copied.')}>Copy challenge link</button>
    {status && <p role="status">{status}</p>}
    {manual && <textarea aria-label="Copy manually" readOnly value={manual} onFocus={e => e.target.select()} />}
  </section>;
}
