// Owner 3 Dec 2026: throwaway inboxes (euploading.com, mailinator.com) made fake sign-ups. Sign-up refuses them; real providers pass.
const d = require('../../api/_lib/disposable');
const fs = require('fs');
let bad = 0; const ok = (c, m) => { console.log((c ? 'OK     ' : 'BROKEN ') + m); if (!c) bad++; };
ok(d('madelinemorris3871@euploading.com') && d('pt90243.1794167435@mailinator.com'), 'euploading.com and mailinator.com are refused');
ok(d('a@x.mailinator.com'), 'a sub-domain of a throwaway domain is refused');
ok(['example.com', 'example.org', 'nothing.invalid', 'box.test'].every(x => d('a@' + x)), 'addresses nobody can ever read are refused too: the names IANA keeps for documents and tests');
ok(!['gmail.com', 'yahoo.com', 'outlook.com', 'icloud.com', 'proton.me', 'hotmail.com', 'gmx.de', 'yahoo.co.uk'].some(x => d('a@' + x)), 'real email providers pass');
const api = fs.readFileSync(__dirname + '/../../api/v1/auth-email.js', 'utf8'), page = fs.readFileSync(__dirname + '/../../index.html', 'utf8') + fs.readFileSync(__dirname + '/../../ftm-app.js', 'utf8')+fs.readFileSync(__dirname + '/../../ftm-staff.js', 'utf8')+fs.readFileSync(__dirname + '/../../ftm-dash.js', 'utf8');
ok(/mode === 'signup' && disposable\(email\)/.test(api), 'auth-email refuses throwaway domains at sign-up');
ok(/err\.status===400\?'Please enter a valid email address\.'/.test(page), 'the sign-up form tells the person to enter a valid email');
console.log(bad ? bad + ' BROKEN' : 'DISPOSABLE OK'); process.exit(bad ? 1 : 0);
