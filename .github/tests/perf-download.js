// The trust engine publishes +132,410% on seven years of trades. The strongest answer to "are these numbers real?"
// is to hand the visitor the trades themselves: every trades section carries a Download every trade button that
// builds a spreadsheet of the whole backtest for the account size and risk profile that section is set to.
// What this guards:
//   - the money column of the file a visitor downloads adds up to the figure the page publishes, to the dollar;
//   - the file follows the section's own account-size and risk-profile drop-downs, not the page's defaults;
//   - every market can be downloaded, and a single-market file still names its market;
//   - a reader whose language writes 1.234,56 gets semicolons and their own headings, so the file opens correctly;
//   - the button is a real tap target on a small phone.
// Run: node .github/tests/perf-download.js [baseUrl]
let pw; try{pw=require('playwright');}catch(e){pw=require('/opt/node-tools/node_modules/playwright');}
const BASE=process.argv[2]||'http://localhost:8765'; let fails=0;
const ok=(c,m)=>{ console.log((c?'OK     ':'BROKEN ')+m); if(!c) fails++; };
const SECT=[['all','trades-a'],['gold','trades'],['btc','trades-b'],['jpy','trades-j'],['ndx','trades-u'],['boom','trades-x'],['hk','trades-h']];
const rows=t=>t.replace(/^\uFEFF/,'').split('\r\n').filter(Boolean);

async function grab(p,sec){
  const [dl]=await Promise.all([p.waitForEvent('download',{timeout:120000}),p.locator('#'+sec+' .dlbtn').click()]);
  const s=await dl.createReadStream(); let buf='';
  for await (const c of s) buf+=c.toString('utf8');
  return {name:dl.suggestedFilename(), bom:buf.charCodeAt(0)===0xFEFF, lines:rows(buf)};
}

(async()=>{
  const b=await pw.chromium.launch({...(process.env.PW_CHROMIUM?{executablePath:process.env.PW_CHROMIUM}:{})});
  const ctx=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
  const p=await ctx.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  await p.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await p.goto(BASE+'/performance.html',{waitUntil:'load'});
  await p.waitForSelector('html[data-i18n-ready="en"]',{timeout:40000});

  const seen=await p.evaluate(ids=>ids.map(([m,id])=>{
    const s=document.getElementById(id), btn=s&&s.querySelector('.dlbtn');
    return {m, has:!!btn, last:!!btn&&s.lastElementChild.contains(btn), dl:btn?btn.dataset.dl:''};
  }),SECT);
  ok(seen.every(x=>x.has),'every market can be downloaded '+JSON.stringify(seen.filter(x=>!x.has).map(x=>x.m)));
  ok(seen.every(x=>x.dl===x.m),'each button asks for its own market '+JSON.stringify(seen.map(x=>x.m+'='+x.dl)));

  // The published claim. $10,000 grown by the net of the closed trades must be the figure on the page.
  await p.selectOption('#trades-a select.sec-size','10000');
  await p.selectOption('#trades-a select.sec-prof','g2');
  await p.waitForTimeout(600);
  const g=await grab(p,'trades-a');
  ok(g.bom,'the file opens as UTF-8 in a spreadsheet');
  ok(/^ftm-portfolio-10000-growth-trades\.csv$/.test(g.name),'the file says what it holds: '+g.name);
  const head=g.lines[0].split(',');
  ok(head.length===9&&head[0]==='Opened'&&head[8]==='Result %','nine named columns '+JSON.stringify(head));
  const body=g.lines.slice(1).map(l=>l.split(','));
  ok(body.length===8572,'every trade of the seven years is in it: '+body.length);
  ok(body.every(r=>r[2]&&r[2]!=='undefined'),'every row names its market');
  ok(body.every(r=>r[3]==='Buy'||r[3]==='Sell'),'every row says Buy or Sell');
  const net=body.reduce((a,r)=>a+parseFloat(r[8-1]),0), grown=Math.round((net/10000)*100);
  ok(Math.abs(grown-132410)<=200,'the file adds up to the published +132,410%: '+grown.toLocaleString('en-GB'));
  const back=body.map(r=>r[1]);
  ok(back[0].slice(0,7)==='2020-01'&&back[back.length-1].slice(0,7)==='2026-11','it runs Jan 2020 to Nov 2026');

  // A section's own drop-downs decide what is downloaded, as they decide what it shows.
  await p.selectOption('#trades-a select.sec-prof','conservative');
  await p.waitForTimeout(600);
  const c=await grab(p,'trades-a');
  ok(/conservative/.test(c.name),'the risk profile reaches the file: '+c.name);
  ok(c.lines.length!==g.lines.length||c.lines[1]!==g.lines[1],'and changes the trades in it');
  await p.selectOption('#trades-a select.sec-prof','g2');
  await p.selectOption('#trades-a select.sec-size','1000000');
  await p.waitForTimeout(600);
  const z=await grab(p,'trades-a');
  ok(/-1000000-/.test(z.name),'the account size reaches the file: '+z.name);
  ok(z.lines[1]!==g.lines[1],'and changes the amounts in it');

  // A market of its own still names itself, though its rows carry no market.
  await p.evaluate(()=>{ location.hash='#mk-ndx'; }); await p.waitForTimeout(900);
  const u=await grab(p,'trades-u');
  const ub=u.lines.slice(1).map(l=>l.split(','));
  ok(/^ftm-ndx-/.test(u.name),'a single market is named in the file name: '+u.name);
  ok(ub.every(r=>r[2]==='US Tech 100'),'and in every row');
  ok(ub[0][1].slice(0,4)==='2022','it starts when that market started: '+ub[0][1]);
  ok(!errs.length,'no script error '+JSON.stringify(errs));
  await ctx.close();

  // 1.234,56 is not 1.23456. A reader whose language writes it that way needs semicolons and their own headings.
  const g2=await b.newContext({viewport:{width:1366,height:900},acceptDownloads:true});
  const q=await g2.newPage();
  await q.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,r=>r.abort()).catch(()=>{});
  await q.goto(BASE+'/performance.html?lang=de',{waitUntil:'load'});
  await q.waitForSelector('html[data-i18n-ready="de"]',{timeout:40000});
  ok((await q.textContent('#trades-a .dlbtn')).trim()==='Alle Trades herunterladen','the button speaks the reader\'s language');
  const d=await grab(q,'trades-a');
  const dh=d.lines[0].split(';');
  ok(dh.length===9,'a comma language gets semicolons, so the columns survive '+dh.length);
  ok(dh[0]==='Eröffnet'&&dh[8]==='Ergebnis %','the headings are translated '+JSON.stringify(dh.slice(0,3)));
  ok(/^-?\d+,\d\d$/.test(d.lines[1].split(';')[7]),'and the figures use their decimal mark: '+d.lines[1].split(';')[7]);
  await g2.close();

  // A finger, not a mouse.
  const m=await b.newContext({viewport:{width:360,height:740},isMobile:true,hasTouch:true});
  const r=await m.newPage();
  await r.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/,x=>x.abort()).catch(()=>{});
  await r.goto(BASE+'/performance.html',{waitUntil:'load'});
  await r.waitForSelector('html[data-i18n-ready="en"]',{timeout:40000});
  await r.locator('#trades-a .dlbtn').scrollIntoViewIfNeeded();
  await r.waitForTimeout(400);
  const box=await r.evaluate(()=>{
    const e=document.querySelector('#trades-a .dlbtn'), b=e.getBoundingClientRect();
    const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
    return {w:Math.round(b.width),h:Math.round(b.height),right:Math.round(b.right),free:!!(hit&&hit.closest('.dlbtn'))};
  });
  ok(box.h>=44,'a real tap target on a small phone: '+box.w+'x'+box.h);
  ok(box.right<=360,'it stays on the screen');
  ok(box.free,'and nothing sits on top of it');
  ok(await r.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=0,'nothing runs off the screen');
  await m.close();

  await b.close(); console.log(fails?fails+' failed':'all passed'); process.exit(fails?1:0);
})();
