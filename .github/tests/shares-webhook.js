// FTM shares bought through Stripe (owner 3 Dec 2026): a 5,000€ (or 4,750€ with the affiliate code) one-off payment is a share,
// never an Auto Trading plan; the buyer becomes a public shareholder in the private shares list with the payment as an investment,
// recorded once even when Stripe sends the event twice. Run: node .github/tests/shares-webhook.js
const path=require('path'); let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
process.env.STRIPE_SECRET_KEY=process.env.STRIPE_SECRET_KEY||'sk_test_x'; process.env.STRIPE_WEBHOOK_SECRET=process.env.STRIPE_WEBHOOK_SECRET||'whsec_x';
const W=require(path.join(__dirname,'../../api/stripe/webhook.js')), Board=require(path.join(__dirname,'../../api/_lib/board.js'));
const s=(a,m,l)=>W.isSharesPayment({amount_total:a,currency:'eur',mode:m||'payment',payment_link:l});
ok(s(500000)&&s(475000)&&s(1000000)&&s(950000),'5,000 / 4,750 / 10,000 / 9,500 EUR one-off = shares');
ok(!s(499900)&&!s(199900)&&!s(49900)&&!s(9900),'4,999 (Lifetime), 1,999, 499 and 99 EUR are plans, not shares');
ok(!s(500000,'subscription')&&!s(500000,'payment','plink_1UHLQXAZWClTb7yxBn9gU95g'),'a subscription or a mapped plan link is never a share');
(async()=>{
  const files={}; const admin={storage:{from:()=>({download:async p=>files[p]?{data:{text:async()=>files[p]}}:{error:{message:'nf'}},upload:async(p,b)=>{ files[p]=b.toString(); return {error:null}; }})}};
  files[Board.FILE]=JSON.stringify(Object.assign(Board.clean({holders:[{id:'abcd1234',name:'Gospel Ubaka',group:'principal',share:60,email:'g@x.com'}],prices:[{year:'2026',price:5000,cur:'EUR'}]}),{updated:null}));
  const sess={id:'cs_test_1',amount_total:500000,currency:'eur',mode:'payment',created:1796342400,customer_details:{email:'ada@example.com',name:'Ada Obi'}};
  let r=await W.recordShares(admin,'ada@example.com','Ada Obi',sess); let d=JSON.parse(files[Board.FILE]);
  const h=d.holders.find(x=>x.email==='ada@example.com');
  ok(/1% to Ada Obi/.test(r)&&h&&h.group==='public'&&h.share===1&&h.since==='2026-12'&&d.investments.length===1&&d.investments[0].amount===5000&&d.investments[0].holder===h.id&&/Stripe cs_test_1/.test(d.investments[0].note),'first share: a public holder with 1% and the 5,000€ investment: '+r);
  r=await W.recordShares(admin,'ada@example.com','Ada Obi',sess); d=JSON.parse(files[Board.FILE]);
  ok(r==='already recorded'&&d.investments.length===1&&d.holders.find(x=>x.email==='ada@example.com').share===1,'the same Stripe event twice records nothing twice');
  r=await W.recordShares(admin,'ADA@example.com','Ada Obi',Object.assign({},sess,{id:'cs_test_2',amount_total:1000000}));
  d=JSON.parse(files[Board.FILE]); ok(/2% to Ada Obi/.test(r)&&d.holders.filter(x=>/ada@example/i.test(x.email)).length===1&&d.holders.find(x=>x.email==='ada@example.com').share===3&&d.investments.length===2,'a second purchase (10,000€) grows the same holder to 3%');
  ok(d.holders.find(x=>x.id==='abcd1234').share===60,'other shareholders are untouched');
  console.log(fails?'FAILED: '+fails:'SHARES WEBHOOK OK'); process.exit(fails?1:0);
})().catch(e=>{ console.log('BROKEN '+e.message); process.exit(1); });
