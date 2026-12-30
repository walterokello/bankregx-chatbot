import { ImageResponse } from 'next/og';
import { sharedScore } from '../../../lib/sharedScore';

export default async function handler(req, res) {
  if (!['HEAD', 'GET'].includes(req.method)) return res.status(405).end();
  const image = req.query.image;
  if (typeof image !== 'string' || !image.endsWith('.png')) return res.status(404).end();
  const card = await sharedScore(image.slice(0,-4));
  if (!card) return res.status(404).end();
  res.setHeader('Content-Type', 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
  if (req.method === 'HEAD') return res.status(200).end();
  const mint = '#64e1c5', gold = '#f4c166';
  const png = new ImageResponse(
    <div style={{ width:'100%',height:'100%',display:'flex',flexDirection:'column',
      padding:'52px 74px',backgroundImage:'linear-gradient(110deg,#061b1c,#134844)',color:'#f4fffc' }}>
      {Array.from({length:12},(_,i) => <div key={i} style={{position:'absolute',borderRadius:'50%',
        border:'2px solid #29605a',width:260+i*40,height:260+i*40,top:-90-i*20,right:-110-i*20}} />)}
      <div style={{display:'flex',fontSize:48,fontWeight:700}}>BankRegX</div>
      <div style={{display:'flex',fontSize:25,letterSpacing:3,color:gold,marginTop:16}}>
        KNOWLEDGE CHALLENGE · {card.date}{card.practice ? ' · PRACTICE' : ''}
      </div>
      <div style={{display:'flex',fontSize:205,letterSpacing:-10,color:mint,fontWeight:700}}>{card.score}%</div>
      <div style={{display:'flex',fontSize:card.title.length > 36 ? 33 : 46}}>{card.title}</div>
      <div style={{display:'flex',justifyContent:'space-between',marginTop:'auto',
        borderTop:'2px solid #497a72',paddingTop:24,fontSize:32}}>
        <span>{card.score === 100 ? 'Can you match my score?' : 'Can you beat my score?'}</span>
        <span style={{color:gold}}>bankregx.com/challenge</span>
      </div>
    </div>, {width:1200,height:630});
  return res.status(200).send(Buffer.from(await png.arrayBuffer()));
}
