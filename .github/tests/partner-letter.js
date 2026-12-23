/* A letter from FTM to someone who is not a member (owner 23 December 2026, writing to the comedian Sabinus):
   it goes out through our own website, in the FTM design, only an owner may send it, the footer never claims the
   reader has an FTM account, every refusal has its own sentence, and every letter is in the permanent record. */
const fs = require('fs'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '../..', p), 'utf8');
let bad = 0;
const ok = (c, m) => { console.log((c ? 'OK    ' : 'BROKEN') + ' ' + m); if (!c) bad++; };

const lib = R('api/_lib/partnerMail.js'), staff = R('api/v1/staff.js'), stf = R('ftm-staff.js'), tpl = R('api/_lib/passwordEmail.js');

ok(/mcp|data:image/.test(lib) === false, 'the letter carries no image data');
ok(/Tpl\.shell\(/.test(lib) && /reason: 'partner'/.test(lib), 'the letter wears the FTM header and the navy footer');
ok(/o\.reason === 'partner'/.test(tpl) && /because FTM wrote to you directly/.test(tpl),
  'the footer never tells a stranger they get it because of an FTM account');
ok(/Invest today, secure tomorrow/.test(tpl), 'the gold line is still in the footer');
ok(/BAD_ADDRESS/.test(lib) && /LETTER_INCOMPLETE/.test(lib) && /MAILER_REFUSED/.test(lib),
  'the library names each reason it refuses');
ok(!/accounts|customer\/|engineClient/.test(lib), 'a partner letter reads no account: it is not a member email');
ok(/fromName: 'FTM Wealth Nation'/.test(lib), 'it leaves as FTM Wealth Nation');
ok(/if \(!via\) throw/.test(lib), 'a letter the mailer would not take is never recorded as sent');

ok(/op === 'partner_mail'/.test(staff) && /op === 'letters_get'/.test(staff), 'the console has both ops');
ok(/partner_mail'\)[\s\S]{0,200}can\('shares'\)/.test(staff), 'only an owner may write to a partner in FTM\u2019s name');
/* Owner 23 December 2026, asked whether the code should stay on single partner letters: "no code for partner
   letters". It is still owners only, still recorded, and anything that reaches members keeps the code. */
ok(!/partner_mail: *'mail_all'/.test(staff), 'one letter to one partner does not ask for the six-digit code');
ok(/broadcast: 'mail_all'/.test(staff) && /letter_send: 'mail_all'/.test(staff),
   'anything that reaches the members still asks for it');
ok(/logIt\(admin, by, 'partner_mail'/.test(staff) && /changed\(admin, by, 'partner_letter'/.test(staff),
  'every letter is in the permanent record, with its words');
ok(/letters_get'\)[\s\S]{0,200}can\('shares'\)/.test(staff), 'only an owner may read the letters FTM sent');

ok(/data-a="pl-send"/.test(stf) && /data-a="pl-sabinus"/.test(stf), 'the console sends a letter and can take the Sabinus one');
ok(/icheazunwena@gmail\.com/.test(stf), 'the Sabinus letter carries his management address');
ok(/function letterWhy\(c\)/.test(stf) && /BAD_ADDRESS/.test(stf) && /MAILER_REFUSED/.test(stf) && /OWNERS_ONLY/.test(stf) && /STEP2/.test(stf),
  'each refusal has its own sentence on the page, never one blank message');
ok(/window\.confirm\('Send this letter to '/.test(stf), 'it asks before a letter leaves FTM');
ok(/op:'letters_get'/.test(stf), 'the letters FTM already sent are listed');
ok(!/Get started|Sign up now|free subscription/i.test(stf.slice(stf.indexOf('var LETTERS='), stf.indexOf('var LETTERS=') + 4000)),
  'the Sabinus letter uses financial words, never "free" and never "get started"');
ok(/granted in full/.test(stf), 'the five-year subscription is "granted in full", the way a financial company says it');
ok(!/\b5\.0\b|FTM MACHINE 5/.test(stf.slice(stf.indexOf('var LETTERS='), stf.indexOf('var LETTERS=') + 4000)),
  'the letter never shows FTM MACHINE\u2019s version number');

/* the words come out as real paragraphs, headings and a list */
const PM = require(path.join(__dirname, '../../api/_lib/partnerMail.js'));
const h = PM.bodyHtml('One.\n\n**A heading**\nTwo **bold** here.\n\n1. first\n2. second\n\nGospel C Ubaka\nFounder, FTM');
ok(/<p style="font-size:15\.5px/.test(h), 'a block of words becomes a paragraph');
ok(/font-weight:bold[^>]*>A heading</.test(h), 'a line in ** on its own becomes a sub-heading');
ok(/<ol /.test(h) && /<li[^>]*>first<\/li>/.test(h), 'a numbered block becomes a real list');
ok(/<b style="color:#0b1640;">bold<\/b>/.test(h), '**bold** inside a sentence is bold');
ok(/Gospel C Ubaka<br>Founder, FTM/.test(h), 'a line the owner broke himself stays broken: a signature is not a sentence');
ok(/>A heading<\/p><p/.test(h), 'a heading stands on its own, never run into the words under it');
ok(!/<script|onerror=/i.test(PM.bodyHtml('<script>alert(1)</script>')), 'anything typed in is escaped, never run');

console.log(bad ? bad + ' BROKEN' : 'PARTNER LETTER OK');
process.exit(bad ? 1 : 0);
