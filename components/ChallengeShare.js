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

  async function share() {
    if (!navigator.share) return copy(text + ' ' + url, 'challenge_share_copied', 'Score and link copied.');
    try {
      let files;
      if (navigator.canShare) {
        const image = cardFile(date, title, score, practice);
        if (navigator.canShare({ files: [image] })) files = [image];
      }
      await navigator.share(files ? { files, text: text + ' ' + url } : { text, url });
      record(files ? 'challenge_image_shared' : 'challenge_shared');
    } catch (error) {
      if (error.name !== 'AbortError') setStatus('Use Copy challenge link instead.');
    }
  }

  return <section className={s.sharing} aria-label="Share your result">
    {code && <img className={s.cardPreview} src={'/api/card/' + code + '.png'}
      alt={text} width="1200" height="630" onError={event => { event.currentTarget.hidden = true; }} />}
    <a className={s.linkedin} href={linkedin} target="_blank" rel="noopener noreferrer"
      onClick={() => record('challenge_linkedin_clicked')}>Share my score on LinkedIn ↗</a>
    <p>Copy the suggested post, then paste it into LinkedIn. If the preview is missing, attach the downloaded scorecard.</p>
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
      <button onClick={share}>More sharing options</button>
    </div>
    <p role="status">{status}</p>
    {manual && <textarea aria-label="Copy manually" readOnly value={manual} onFocus={e => e.target.select()} />}
  </section>;
}
