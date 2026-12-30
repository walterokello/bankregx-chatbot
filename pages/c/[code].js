import Head from 'next/head';
import { useEffect } from 'react';
import { sharedScore } from '../../lib/sharedScore';

export async function getServerSideProps({ params, res }) {
  const card = await sharedScore(params.code);
  if (!card) return { notFound: true };
  res.setHeader('Cache-Control', 'public, s-maxage=3600');
  return { props: { card, code: params.code } };
}

export default function ScoreLink({ card, code }) {
  const target = '/challenge?date=' + card.date + '&utm_source=linkedin&utm_medium=social&utm_campaign=daily_challenge';
  useEffect(() => { window.location.replace(target); }, [target]);
  const origin = 'https://www.bankregx.com';
  const title = card.score + '% ' + (card.practice ? 'in practice ' : '') + 'on the BankRegX Knowledge Challenge';
  const description = card.title + ' · Test your judgement in under 60 seconds.';
  return <>
    <Head>
      <title>{title}</title>
      <meta name="robots" content="noindex" />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={origin + '/c/' + code} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={origin + '/api/card/' + code + '.png'} />
      <meta property="og:image:width" content="1200" />
      <meta property="og:image:height" content="630" />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:alt" content={title + ' — ' + card.title} />
      <meta name="twitter:card" content="summary_large_image" />
    </Head>
    <main><h1>{title}</h1><p>{description}</p><a href={target}>Take the challenge</a></main>
  </>;
}
