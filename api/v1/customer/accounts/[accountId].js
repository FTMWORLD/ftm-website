/* DELETE /api/v1/customer/accounts/{accountId} — remove a connected
   account. Deployed and proven live 2026-09-29. The engine keeps the
   record internally; for the customer it disappears from GET /accounts
   and its /history and /positions start 404ing.

   200 -> { ok:true, account_id, removed:true } */

const { verifyCustomer, callEngine } = require('../../../_lib/engineClient');

const STATUS_FOR_CODE = {
  UNAUTHENTICATED: 401,
  CUSTOMER_NOT_PERMITTED: 403,
  ACCOUNT_NOT_FOUND: 404,
  OPEN_POSITIONS: 409,
  ACCOUNT_PROVISIONED: 409,
  CUSTOMER_API_NOT_CONFIGURED: 503,
  INTERNAL_SERVER_ERROR: 500
};

module.exports = async function handler(req, res) {
  if (req.method !== 'DELETE') {
    res.status(405).json({ ok: false, error: 'METHOD_NOT_ALLOWED' });
    return;
  }

  const user = await verifyCustomer(req).catch(function(e){
    console.error('verifyCustomer threw:', e.message);
    return null;
  });
  if (!user) {
    res.status(401).json({ ok: false, error: 'UNAUTHENTICATED', message: 'Your session has expired. Log in again and retry.' });
    return;
  }

  const accountId = req.query.accountId;
  if (!accountId) {
    res.status(400).json({ ok: false, error: 'VALIDATION_FAILED', message: 'Missing account id.' });
    return;
  }

  /* The dangerous moment (owner 16 December 2026): taking a trading account off FTM needs the code FTM emails.
     ?device=<this device>&code=<six digits>, api/_lib/step2.js. When FTM cannot reach the login store the
     action is never blocked: the customer is never locked out of their own account by our own outage. */
  if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const admin = require('@supabase/supabase-js').createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
      const g = await require('../../../_lib/step2').guard(admin, user, { act: 'account_disconnect', dev: req.query.device, code: req.query.code });
      if (!g.ok) { res.status(g.status).json(g); return; }
    } catch (e) { console.error('step2 disconnect:', e.message); }
  }

  try {
    var result = await callEngine(
      '/api/v1/customer/accounts/' + encodeURIComponent(accountId),
      { method: 'DELETE', authSubject: user.id, authEmail: user.email }
    );
    if (result.ok) {
      res.status(result.status).json(result.body);
      return;
    }
    var code = result.body && result.body.error;
    var status = STATUS_FOR_CODE[code] || result.status || 500;
    res.status(status).json({ ok: false, error: code || 'INTERNAL_SERVER_ERROR', message: (result.body && typeof result.body.message === 'string') ? result.body.message.slice(0, 300) : undefined });
  } catch (e) {
    console.error('FTM account removal: engine unreachable:', e.message);
    res.status(502).json({ ok: false, error: 'ENGINE_UNREACHABLE', message: 'Could not reach the FTM engine. Try again shortly.' });
  }
};
