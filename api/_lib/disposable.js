/* Throwaway (disposable) email domains: inboxes anyone can read, used by bots and testers (owner 3 Dec 2026: six sign-ups from
   euploading.com and mailinator.com). Sign-up refuses them with INVALID_EMAIL. Source: the public disposable-email-domains lists. */
const D = new Set(('euploading.com mailinator.com mailinator.net mailinator.org guerrillamail.com guerrillamail.net guerrillamail.org guerrillamail.biz '
  + 'guerrillamailblock.com sharklasers.com grr.la pokemail.net spam4.me 10minutemail.com 10minutemail.net 10minutemail.co.uk 20minutemail.com '
  + 'temp-mail.org temp-mail.io tempmail.com tempmail.net tempmail.dev tempmailo.com tempmail.plus tempr.email tmpmail.org tmpmail.net tmails.net '
  + 'yopmail.com yopmail.net yopmail.fr cool.fr.nf jetable.org jetable.fr.nf nospam.ze.tc nomail.xl.cx mega.zik.dj speed.1s.fr courriel.fr.nf moncourrier.fr.nf monemail.fr.nf monmail.fr.nf '
  + 'throwawaymail.com trashmail.com trashmail.de trashmail.net trashmail.me trashmail.io wegwerfmail.de wegwerfmail.net einrot.com '
  + 'dispostable.com getnada.com nada.email getairmail.com maildrop.cc mailnesia.com mailcatch.com mintemail.com mohmal.com '
  + 'emailondeck.com fakeinbox.com fakemail.net fake-mail.net mytemp.email tempinbox.com spambox.us spamgourmet.com mailpoof.com '
  + 'burnermail.io inboxkitten.com mail.tm mail.gw linshiyouxiang.net 33mail.com anonaddy.me emailfake.com email-fake.com '
  + 'generator.email tempmailaddress.com crazymailing.com mailforspam.com discard.email discardmail.com discardmail.de '
  + 'spamdecoy.net mailexpire.com incognitomail.org mailhazard.com mvrht.com byom.de trbvm.com armyspy.com cuvox.de dayrep.com '
  + 'einrot.de fleckens.hu gustr.com jourrapide.com rhyta.com superrito.com teleworm.us eu.tempm.com tempm.com 1secmail.com 1secmail.net 1secmail.org '
  + 'esiix.com wwjmp.com xojxe.com yoggm.com dcctb.com kzccv.com qiott.com wuuvo.com vjuum.com laafd.com txcct.com rteet.com dpptd.com '
  + 'emltmp.com tmpbox.net tmpeml.com tmpnator.live mailsac.com inboxbear.com mail7.io spambog.com spambog.de spambog.ru '
  + 'mailinater.com mailinator2.com notmailinator.com reallymymail.com binkmail.com bobmail.info chammy.info devnullmail.com letthemeatspam.com '
  + 'mailin8r.com mailinator.us sogetthis.com spamherelots.com thisisnotmyrealemail.com tradermail.info veryrealemail.com zippymail.info '
  + 'tempail.com tempemail.net temporary-mail.net mailtemp.net easytrashmail.com fexpost.com fexbox.org mailbox.in.ua '
  + 'example.com example.net example.org example.edu').split(/\s+/));
module.exports = function disposable(email) {
  const d = String(email || '').toLowerCase().split('@')[1] || '';
  if (D.has(d)) return true;
  if (/\.(test|invalid|localhost|example)$/.test(d)) return true;
  const p = d.split('.'); for (let i = 1; i < p.length - 1; i++) if (D.has(p.slice(i).join('.'))) return true;  // sub.mailinator.com
  return false;
};
