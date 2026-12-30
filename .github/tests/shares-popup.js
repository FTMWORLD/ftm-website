// FTM shares (owner 2 Dec 2026): the investment section's "FTM shares" button and the client-area menu item open the share pop-up:
// the projection, 1 share = 1% = 5,000€, buy (only with an FTM account; Stripe link, or an email to FTM until the link is set), See performance.
// Run: node .github/tests/shares-popup.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0; const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
(async()=>{ const b=await pw.chromium.launch();
  for(const [n,vp] of [['laptop',{width:1366,height:850}],['phone',{width:390,height:844}],['small phone',{width:360,height:740}]]){
    const p=await b.newPage({viewport:vp}); const errs=[]; p.on('pageerror',e=>errs.push(e.message)); await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
    await p.goto(BASE+'/',{waitUntil:'load'}); await p.waitForTimeout(700);
    ok(await p.evaluate(()=>!/Investor log in/.test(document.querySelector('.inv-cta').textContent)&&!!document.querySelector('.inv-cta .js-shares')),n+': the investment section has "FTM shares" instead of "Investor log in"');
    await p.evaluate(()=>document.querySelector('.inv-cta .js-shares').scrollIntoView({block:'center'})); await p.waitForTimeout(300); await p.click('.inv-cta .js-shares'); await p.waitForTimeout(400);
    let r=await p.evaluate(()=>{ const m=document.getElementById('shpModal'), c=m.querySelector('.ss-card').getBoundingClientRect(); return {open:!m.hidden, t:m.innerText.replace(/\s+/g,' '), join:!!m.querySelector('.shp-join'), buy:!!m.querySelector('.shp-buy'), perf:(m.querySelector('.shp-perf')||{}).getAttribute&&m.querySelector('.shp-perf').getAttribute('href'), fits:c.left>=0&&c.right<=innerWidth}; });
    ok(r.open&&/\$1 trillion company by 2030/.test(r.t)&&/5,000€/.test(r.t)&&/1% of FTM public shares/.test(r.t)&&r.join&&!r.buy&&r.perf==='/performance.html'&&r.fits,n+': logged out, the pop-up shows the projection, the price and asks to create an account first '+JSON.stringify({join:r.join,fits:r.fits}));
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.evaluate(()=>{ window.FTM.session={email:'ada@example.com',products:[]}; FTM.openShares(); }); await p.waitForTimeout(300);
    r=await p.evaluate(()=>{ const a=document.querySelector('#shpModal .shp-buy'); return a?{href:a.getAttribute('href'),t:a.textContent}:null; });
    ok(r&&/Buy 1 share/.test(r.t)&&/(buy\.stripe\.com|mailto:ftmwebnation@gmail\.com)/.test(r.href)&&/ada%40example\.com|ada@example\.com/.test(decodeURIComponent(r.href)),n+': with an account, the pop-up shows "Buy 1 share · 5,000€" '+JSON.stringify(r));
    ok(await p.evaluate(()=>!!document.querySelector('#appView .app-nav-item.nav-shares')),n+': the client area menu has "FTM shares"');
    // owner 3 Dec 2026: a shareholder (email on the staff Shares list) sees their own page instead of the buy pop-up
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    await p.route('**/api/v1/fx',rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,rates:{EUR:1,USD:1.1,GBP:0.85,NGN:1700}})}));
    await p.route('**/api/v1/shares',rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,holder:{name:'Ada Obi',group:'public',share:2,since:'2026-11',serial:'P-12'},investments:[{date:'2026-11-05',amount:5000,cur:'EUR',note:'1% · Stripe cs_1'},{date:'2026-12-01',amount:5000,cur:'EUR',note:'1% · Stripe cs_2'}],payouts:[{date:'2026-12-02',amount:120,cur:'EUR',kind:'dividend'}],prices:[{year:'2026',price:5000,cur:'EUR'}],rules:['Dividends are paid every December.'],events:[{title:'End of year meeting',rule:'last-saturday-december',status:'planned'}]})}));
    await p.evaluate(()=>{ window.FTM.auth=Object.assign(window.FTM.auth||{},{getAccessToken:()=>Promise.resolve('t')}); window.FTM.session={email:'ada@example.com',products:[]}; FTM.openShares(); }); await p.waitForTimeout(600);
    r=await p.evaluate(()=>{ const m=document.getElementById('shpModal'), c=m.querySelector('.ss-card').getBoundingClientRect(), t=m.innerText.replace(/\s+/g,' '); return {t, fits:c.right<=innerWidth&&c.left>=0, buy:!!m.querySelector('.shp-buy'), tiles:[...m.querySelectorAll('.shp-tiles b')].every(b=>b.scrollWidth<=b.clientWidth+1), rows:m.querySelectorAll('.shp-row').length}; });
    ok(/Your FTM shares/.test(r.t)&&/Ada Obi/.test(r.t)&&/Public shareholder/.test(r.t)&&/2%/.test(r.t)&&/€10,000/.test(r.t)&&/€120/.test(r.t)&&!/1% of FTM public shares/.test(r.t)&&r.buy&&r.fits&&r.tiles&&r.rows>=3,n+': a shareholder sees their page (share 2%, value €10,000, invested, paid out, rows) and can buy more: '+JSON.stringify({fits:r.fits,tiles:r.tiles,rows:r.rows,t:r.t.slice(0,160)}));
    /* Owner 20 December 2026: "every client should be able to see on their shares page that the value of their shares
       will be this worth if by 2030 FTM realizes its target". 2% of a $1 trillion company is $20 billion, which in
       euros at these rates is EUR 18.2B, and today's EUR 10,000 makes it 1.8M times over. Short figure on the card,
       the exact amount on a tap, and it must read as FTM's goal, never as a promise. */
    let g=await p.evaluate(()=>{ const e=document.querySelector('#shpModal .shp-goal'); if(!e) return null;
      const b=e.querySelector('b'), c=e.getBoundingClientRect();
      return {head:e.querySelector('h4').textContent, fig:b.textContent, full:b.getAttribute('data-full'),
        line:(e.querySelector('span')||{}).textContent, mult:(e.querySelector('i')||{}).textContent,
        foot:(e.querySelector('p')||{}).textContent, fits:c.left>=0&&c.right<=innerWidth+1,
        inside:b.scrollWidth<=b.clientWidth+1}; });
    ok(g&&/If FTM reaches its 2030 goal/.test(g.head)&&/^\u20AC18\.2B$/.test(g.fig)&&/18,181,818,182/.test(String(g.full))&&
       /2% of a \$1 trillion company/.test(g.line)&&/1\.8M\u00d7/.test(String(g.mult))&&/goal for 2030/.test(String(g.foot))&&
       !/guarantee|promise(d)? to/i.test(String(g.foot))&&g.fits&&g.inside,
      n+': the shares page shows what 2% would be worth at the 2030 goal '+JSON.stringify(g));
    await p.keyboard.press('Escape'); await p.unroute('**/api/v1/shares'); await p.route('**/api/v1/shares',rt=>rt.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"holder":null}'}));
    await p.evaluate(()=>{ window.FTM.session={email:'bob@example.com',products:[]}; FTM.openShares(); }); await p.waitForTimeout(600);
    r=await p.evaluate(()=>document.getElementById('shpModal').innerText.replace(/\s+/g,' '));
    ok(/1% of FTM public shares/.test(r)&&!/Your FTM shares/.test(r),n+': someone without shares still gets the buy pop-up');
    /* Owner 17 December 2026, with a screenshot: he filled in "Were you with FTM in the early years?" and Send
       answered "That did not work. Please try again." The month box was a type=month input, which Safari serves as
       a plain text field, so what he typed was never a month and the server refused it. It is two drop-downs now,
       and every refusal says what is wrong. */
    let sent=null;
    await p.route('**/api/v1/customer/claim',rt=>{ const q=rt.request();
      if(q.method()!=='POST') return rt.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"claim":null,"holder":false}'});
      sent=JSON.parse(q.postData()||'{}');
      return rt.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"claim":{"status":"pending"}}'}); });
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.evaluate(()=>{ window.FTM.session={email:'bob@example.com',products:[]}; FTM.openShares(); }); await p.waitForTimeout(600);
    await p.evaluate(()=>{ const d=document.querySelector('#shpModal .shp-claim'); if(d) d.open=true; }); await p.waitForTimeout(150);
    let cf=await p.evaluate(()=>{ const m=document.getElementById('shpModal');
      return { mon:!!m.querySelector('#clMon'), yr:!!m.querySelector('#clYr'), old:!!m.querySelector('#clWhen'),
        mons:m.querySelectorAll('#clMon option').length, yrs:[...m.querySelectorAll('#clYr option')].map(o=>o.value).filter(Boolean) }; });
    ok(cf.mon&&cf.yr&&!cf.old&&cf.mons===13&&cf.yrs[0]===String(new Date().getFullYear()),
      n+': the month is chosen from drop-downs that work in every browser ('+cf.mons+' months, newest year '+cf.yrs[0]+')');
    await p.click('#shpModal .shp-cs'); await p.waitForTimeout(200);
    ok(await p.evaluate(()=>document.querySelector('#shpModal .shp-cm').textContent.trim())==='Tell us how much you put in.'&&sent===null,
      n+': with nothing filled in it says what is missing instead of failing');
    /* Owner 20 December 2026: "nobody can fill more than 5,000 because none of them have invested more than that ...
       so that somebody doesn't go there and write 100,000 and it gets approved and almost all the shares are with
       the person." The founding members' tenth is split by these amounts, so the form itself holds the ceiling and
       says it; the server holds it too, in euro value, whichever currency was chosen. */
    let cap=await p.evaluate(()=>({max:document.querySelector('#shpModal #clAmt').getAttribute('max'),
      say:(document.querySelector('#shpModal .shp-cmax')||{}).textContent}));
    ok(cap.max==='5000'&&/5,000/.test(String(cap.say)),n+': the amount box says the most that can be entered '+JSON.stringify(cap));
    await p.fill('#shpModal #clAmt','100000'); await p.waitForTimeout(120);
    let over=await p.evaluate(()=>({v:document.querySelector('#shpModal #clAmt').value,
      m:document.querySelector('#shpModal .shp-cm').textContent.trim()}));
    ok(over.v==='5000'&&/5,000/.test(over.m),n+': typing 100,000 is brought back to 5,000 and said out loud '+JSON.stringify(over));
    await p.fill('#shpModal #clAmt','4800'); await p.click('#shpModal .shp-cs'); await p.waitForTimeout(200);
    ok(await p.evaluate(()=>document.querySelector('#shpModal .shp-cm').textContent.trim())==='Choose the month and the year.'&&sent===null,
      n+': and asks for the month and the year');
    await p.selectOption('#shpModal #clMon','04'); await p.selectOption('#shpModal #clYr','2023');
    await p.click('#shpModal .shp-cs'); await p.waitForTimeout(400);
    ok(sent&&sent.when==='2023-04'&&String(sent.lost)==='4800'&&sent.cur==='EUR',
      n+': a filled note reaches FTM with a real month '+JSON.stringify(sent));
    ok(/FTM is checking your note/.test(await p.evaluate(()=>document.querySelector('#shpModal .shp-claim').innerText)),
      n+': and the member is told it is being checked');
    await p.unroute('**/api/v1/customer/claim');
    await p.route('**/api/v1/customer/claim',rt=>rt.fulfill({status:200,contentType:'application/json',body:'{"ok":true,"claim":null,"holder":true}'}));
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.evaluate(()=>FTM.openShares()); await p.waitForTimeout(600);
    ok(/You already hold FTM shares/.test(await p.evaluate(()=>document.getElementById('shpModal').innerText))&&
       await p.evaluate(()=>!document.querySelector('#shpModal #clAmt')),
      n+': a shareholder is not asked to claim at all');
    await p.unroute('**/api/v1/customer/claim');

    /* Owner 18 December 2026, reading his own FTM shares page: "paid out 243 plus 400. Why ... not just write
       643 there?"; "money FTM has taken in. Why not just write revenue?"; running costs are the 30% the board's
       rule allows; what shareholders get is principal + public together; "my part should be 58% of the 10% of
       the revenue". Every figure is ONE converted number, every tile comes off the revenue by the rule, and
       the figures can be read for any period. */
    const SPLIT=[{key:'savings',pct:50,name:'Savings'},{key:'expenditure',pct:30,name:'Running FTM'},
      {key:'principal',pct:10,name:'Principal shareholders'},{key:'public',pct:5,name:'Public shareholders'},
      {key:'reserve',pct:4,name:'Reserve'},{key:'donations',pct:1,name:'Donations'}];
    const SHJ=q=>({ok:true,holder:{name:'Ada Obi',group:'principal',share:58,since:'2023-06',serial:'P-1'},
      income:{at:new Date().toISOString(),from:q.from||'2023-06-14',to:q.to||'2026-12-18',payments:q.from?3:7,
        first:q.from?'2026-12-01':'2023-06-14',inCur:q.from?{EUR:300}:{EUR:2100},byCur:q.from?{EUR:300}:{EUR:2100},
        costCur:{EUR:151,USD:110},group:'principal',groupPct:10,groupName:'Principal shareholders',slicePct:58,split:SPLIT},
      investments:[{date:'2023-06',amount:5000,cur:'EUR',note:'1%'}],
      payouts:[{date:'2026-11',amount:243,cur:'EUR',kind:'dividend'},{date:'2026-12',amount:400,cur:'USD',kind:'dividend'}],
      prices:[{year:'2026',price:5000,cur:'EUR'}],rules:[],events:[],
      gate:{key:'dividends',on:'income',need:50000,cur:'EUR',have:1859.64,left:48140.36,pct:3.7,open:false}});
    await p.route('**/api/v1/fx*',rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify({ok:true,rates:{EUR:1,USD:1.1,GBP:0.85,NGN:1700}})}));
    let askedQ=[];
    await p.unroute('**/api/v1/shares');
    await p.route('**/api/v1/shares*',rt=>{ const u=new URL(rt.request().url()), q={from:u.searchParams.get('from'),to:u.searchParams.get('to')};
      askedQ.push(q); return rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(SHJ(q))}); });
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    await p.evaluate(()=>{ try{ localStorage.removeItem('ftm-pd-shinc'); }catch(e){} if(FTM.forgetAll) FTM.forgetAll();
      window.FTM.session={email:'ada@example.com',products:[]}; FTM.openShares(); });
    await p.waitForTimeout(900);
    let inc=await p.evaluate(()=>{ const m=document.getElementById('shpModal'), b=m.querySelector('.shp-inc');
      const tile=t=>{ const d=[...b.querySelectorAll('.shp-tiles>div')].find(x=>x.querySelector('span').textContent.trim()===t); return d?d.querySelector('b').textContent.trim():null; };
      return { t:m.innerText.replace(/\s+/g,' '), rev:tile('FTM revenue'), run:tile('Running costs'),
        hold:tile('Shareholders portion'), div:tile('Your dividend'),
        small:[...b.querySelectorAll('.shp-tiles small')].map(x=>x.textContent.trim()),
        pd:!!b.querySelector('select.pd-sel[data-pd="shinc"]'),
        paid:[...m.querySelectorAll('.shp-tiles>div')].filter(x=>x.querySelector('span').textContent.trim()==='Paid out').map(x=>x.querySelector('b').textContent.trim())[0],
        tiles:[...m.querySelectorAll('.shp-tiles b')].every(x=>x.scrollWidth<=x.clientWidth+1) }; });
    ok(inc.rev==='\u20AC2,100'&&!/ \+ /.test(inc.t),n+': FTM revenue is one figure, never "243 + 400" '+JSON.stringify({rev:inc.rev}));
    ok(inc.paid==='\u20AC606.64',n+': 243 EUR and 400 USD paid out are shown as one converted figure '+inc.paid);
    ok(inc.run==='\u20AC630',n+': running costs are the 30% of revenue the board\u2019s rule allows, not a list of costs ('+inc.run+')');
    ok(inc.hold==='\u20AC315',n+': the shareholders portion is principal 10% + public 5% of revenue ('+inc.hold+')');
    ok(inc.div==='\u20AC121.80',n+': the dividend is 58% of the 10% of REVENUE ('+inc.div+')');
    ok(/5\.8% of revenue/.test(inc.small.join(' '))&&/7 payments since/.test(inc.small.join(' '))&&/2023/.test(inc.small.join(' ')),
      n+': each figure says what it is, and the date is named '+JSON.stringify(inc.small));
    ok(inc.pd&&inc.tiles,n+': the figures carry their own period drop-down and every figure fits '+JSON.stringify({pd:inc.pd,tiles:inc.tiles}));
    // 30 December 2026: the header began with a stray "·" when a name was missing, and two captions were bare numbers ("0", "1").
    const hdr=await p.evaluate(()=>{ const m=document.getElementById('shpModal'); return { sub:m.querySelector('.shp-hero p').textContent.trim(),
      caps:[...m.querySelectorAll('.shp-tiles small')].map(x=>x.textContent.trim()) }; });
    ok(!/^·|·$|· ·/.test(hdr.sub)&&hdr.caps.every(c=>!/^\d+$/.test(c)&&!/ —$/.test(c)),n+': the header has no loose "·" and no caption is a bare number or ends in a dash '+JSON.stringify(hdr));
    askedQ=[];
    await p.selectOption('#shpModal select.pd-sel[data-pd="shinc"]','month'); await p.waitForTimeout(800);
    let inc2=await p.evaluate(()=>{ const b=document.querySelector('#shpModal .shp-inc');
      const tile=t=>{ const d=[...b.querySelectorAll('.shp-tiles>div')].find(x=>x.querySelector('span').textContent.trim()===t); return d?d.querySelector('b').textContent.trim():null; };
      return { rev:tile('FTM revenue'), div:tile('Your dividend') }; });
    ok(askedQ.length&&/^\d{4}-\d{2}-\d{2}$/.test(askedQ[0].from||'')&&inc2.rev==='\u20AC300'&&inc2.div==='\u20AC17.40',
      n+': choosing a period reads the same figures for those days only '+JSON.stringify({q:askedQ[0],rev:inc2.rev,div:inc2.div}));
    await p.evaluate(()=>{ try{ localStorage.removeItem('ftm-pd-shinc'); }catch(e){} });
    await p.unroute('**/api/v1/shares*'); await p.unroute('**/api/v1/fx*');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);

    /* Owner 18 December 2026: "FTM will start paying shareholders after we hit 50,000 euros. In income, not
       revenue, in income." The page says it plainly, with how far FTM is. */
    ok(/Dividends start when FTM income reaches \u20AC50,000/.test(inc.t)&&/\u20AC1,859.64 of \u20AC50,000/.test(inc.t),
      n+': the page says when the dividends start, and how far FTM is');

    /* Owner 18 December 2026, about a founding member's page: the share of FTM, the value of it and the amount put
       in all read as nothing. A founding member holds a slice of the founding members' tenth of the public shares,
       so every one of those is a real figure. And a member who is in two groups is counted in BOTH, rather than in
       the larger one only. */
    const B=require('../../api/_lib/board.js'), FIN=require('../../api/_lib/finance.js');
    const HOLDERS=[{id:'a',group:'early',lost:4000},{id:'b',group:'early',lost:1000},{id:'c',group:'public',share:0.6,email:'t@x.com'}];
    ok(Math.abs(B.sliceOf(HOLDERS,HOLDERS[0])-80)<0.01&&Math.abs(B.pctOfFtm(HOLDERS,HOLDERS[0],FIN.SPLIT)-0.4)<0.01,
      n+': a founding member who put in four fifths of the total holds 80% of the founding members\u2019 pot, which is 0.4% of FTM');
    const TWO=B.partsFor(HOLDERS,[HOLDERS[1],HOLDERS[2]],FIN.SPLIT);
    ok(TWO.length===2&&Math.abs(B.revPctOf(TWO)-4.6)<0.01,
      n+': a member in two groups is counted in both ('+JSON.stringify(TWO.map(x=>x.group+' '+x.pct))+')');

    const EARLY={ok:true,holder:{name:'E Member',group:'early',share:0.4,since:'2020-01',serial:'',
        parts:[{group:'early',name:'Founding members',groupPct:0.5,slicePct:80,pct:0.4,own:0.4}],
        lost:4000,lostCur:'EUR'},
      investments:[],payouts:[],prices:[{year:'2026',price:5000,cur:'EUR'}],rules:[],events:[]};
    await p.route('**/api/v1/shares*',rt=>rt.fulfill({status:200,contentType:'application/json',body:JSON.stringify(EARLY)}));
    await p.evaluate(()=>{ if(FTM.forgetAll) FTM.forgetAll(); window.FTM.session={email:'early@example.com',products:[]}; FTM.openShares(); });
    await p.waitForTimeout(900);
    const ear=await p.evaluate(()=>{ const m=document.getElementById('shpModal');
      const tile=t=>{ const d=[...m.querySelectorAll('.shp-tiles>div')].find(x=>x.querySelector('span').textContent.trim()===t);
        return d?{v:d.querySelector('b').textContent.trim(),s:(d.querySelector('small')||{}).textContent.trim()}:null; };
      return { who:(m.querySelector('.shp-hero p')||{}).textContent||'', share:tile('Your share'), val:tile('Value today'),
        inv:tile('Invested'), rule:(m.querySelector('.shp-rule')||{}).textContent||'' }; });
    ok(ear.share&&ear.share.v==='0.4%',n+': a founding member\u2019s share of FTM is a real figure, never 0% ('+(ear.share||{}).v+')');
    ok(ear.val&&/2,000/.test(ear.val.v),n+': and the value of it follows the share price ('+(ear.val||{}).v+')');
    ok(ear.inv&&/4,000/.test(ear.inv.v)&&/early years/.test(ear.inv.s),
      n+': what they put in in the early years is shown as what they invested ('+JSON.stringify(ear.inv)+')');
    ok(/Founding member/.test(ear.who)&&/80% of the founding members/.test(ear.rule),
      n+': the page names the group and the slice they hold of it ('+ear.rule+')');
    await p.unroute('**/api/v1/shares*');
    await p.keyboard.press('Escape'); await p.waitForTimeout(150);

    ok(!errs.length,n+': no script errors '+(errs[0]||'')); await p.close(); }
  await b.close(); console.log(fails?'FAILED: '+fails:'SHARES POPUP OK'); process.exit(fails?1:0); })();
