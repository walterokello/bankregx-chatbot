import { useState } from 'react';
import { downloadCard, shareContent, cardFile } from '../lib/challengeSharing';
import s from '../styles/Challenge.module.css';

export default function ChallengeShare({ question, score, practice, code, record }) {
  const [status, setStatus] = useState('');
  const [manual, setManual] = useState('');
  const { date, title } = question;
  const { url, text, linkedin, post } = shareContent(date, title, score, practice, code);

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
      setStatus('Attach the downloaded PNG as a photo in LinkedIn, then paste your post.');
    } catch { setStatus('Unable to generate the scorecard. Try copying the post instead.'); }
  }

  async function shareCard() {
    if (!navigator.share || !navigator.canShare) return download();
    try {
      // Send only the photo so apps cannot substitute a link preview.
      const files = [cardFile(date, title, score, practice)];
      if (!navigator.canShare({ files })) return download();
      await navigator.share({ files });
      record('challenge_image_shared');
    } catch (error) {
      if (error.name !== 'AbortError') download();
    }
  }

  return <section className={s.sharing} aria-label="Share your result">
    {code && <img className={s.cardPreview} src={'/api/card/' + code + '.png'}
      alt={text} width="1200" height="630" onError={event => { event.currentTarget.hidden = true; }} />}
    <p>Copy the post first, then choose a link preview or a full-size photo.</p>
    <button className={s.copyPost} onClick={() => copy(post, 'challenge_post_copied', 'Post copied. Paste it into LinkedIn.')}>Copy LinkedIn post</button>
    <p role="status">{status}</p>
    <details>
      <summary>Preview suggested post</summary>
      <p>{post}</p>
    </details>
    <div className={s.actions}>
      <a className={s.linkedin} href={linkedin} target="_blank" rel="noopener noreferrer"
        onClick={() => record('challenge_linkedin_clicked')}>Share on LinkedIn</a>
      <button className={s.primary} onClick={shareCard}>Share my scorecard</button>
    </div>
    <p>For a photo, choose Share my scorecard, select LinkedIn and paste your post. If sharing is unavailable, the image downloads instead.</p>
    <div className={s.actions}>
      <button onClick={download}>Download scorecard</button>
      <button onClick={() => copy(url, 'challenge_link_copied', 'Challenge link copied.')}>Copy challenge link</button>
    </div>
    {manual && <textarea aria-label="Copy manually" readOnly value={manual} onFocus={e => e.target.select()} />}
  </section>;
}
