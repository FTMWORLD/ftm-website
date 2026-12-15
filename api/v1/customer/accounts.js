/* GET /api/v1/customer/accounts — list this customer's real accounts.
   POST /api/v1/customer/accounts — connect a new one.
   POST shape confirmed live, 2026-09-23, against the engine's own proven
   implementation. GET is built against contract v0.1 §4's documented
   response shape — that specific response has not yet been proven live
   the way POST has (POST was tested end to end tonight; GET has not),
   so treat its exact field names as best-available rather than confirmed
   until someone sees a real 200 come back through it.

   Flow: verify the browser's Supabase session server-side, resolve it to
   the engine's identity header, forward the request, map the response
   (and any error) back to the browser without ever exposing the engine's
   own bearer token or the raw ACCESS/engine error body. */

const { verifyCustomer, callEngine } = require('../../_lib/engineClient');

/* Never invent wording for an error the engine didn't send — that risks
   guessing wrong about what happened. Only the codes below are known and
   safe to reword; anything else passes through as a generic message with
   the engine's own code attached, so the browser can still branch on it
   without us fabricating user-facing text for a case we haven't seen. */
const STATUS_FOR_CODE = {
  UNAUTHENTICATED: 401,
  CUSTOMER_NOT_PERMITTED: 403,
  ACCOUNT_ALREADY_CONNECTED: 409,
  ACCOUNT_REMOVAL_IN_PROGRESS: 409,
  ACCOUNT_LIMIT: 409,
  VALIDATION_FAILED: 422,
  CUSTOMER_API_NOT_CONFIGURED: 503,
  INTERNAL_SERVER_ERROR: 500
};

const alerted = new Set(); // one alert per login per warm instance

module.exports = async function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'POST') {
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

  if (req.method === 'GET') {
    try {
      var q = req.query || {};
      var waitFor = String(q.wait_for || ''), since = String(q.since || '');
      var waitS = Math.max(0, Math.min(8, parseInt(q.wait, 10) || 0));
      var path = '/api/v1/customer/accounts';
      if (/^[0-9a-zA-Z-]{8,64}$/.test(waitFor) && since && since.length <= 200 && waitS > 0) {
        path += '?wait_for=' + encodeURIComponent(waitFor) + '&since=' + encodeURIComponent(since) + '&wait=' + waitS;
      }
      var listResult = await callEngine(path, {
        method: 'GET',
        authSubject: user.id,
        authEmail: user.email,
        timeoutMs: path.indexOf('wait_for=') > -1 ? (waitS + 6) * 1000 : 25000
      });
      if (listResult.ok) {
        // { ok:true, accounts:[...] } — passed straight through. The
        // browser's mapAccount() already defends against fields this
        // response might not include (primary, last_sync_at), so an
        // exact shape mismatch degrades gracefully rather than crashing.
        res.status(listResult.status).json(listResult.body);
        return;
      }
      var listCode = listResult.body && listResult.body.error;
      // The email belongs to an earlier engine customer under another login (for example a deleted and
      // re-created Supabase user). The engine never merges silently, so FTM is emailed to re-link it.
      if (listCode === 'EMAIL_ALREADY_REGISTERED' && !alerted.has(user.id)) {
        alerted.add(user.id);
        try { await require('../../stripe/webhook.js').alertFtm('Customer login needs re-linking', [['Customer', user.email], ['New login id', user.id], ['Engine answer', '409 EMAIL_ALREADY_REGISTERED'], ['Action', 'Ask FTM ENGINE to re-link this email to the new login']]); } catch (e) {}
      }
      var listStatus = STATUS_FOR_CODE[listCode] || listResult.status || 500;
      res.status(listStatus).json({ ok: false, error: listCode || 'INTERNAL_SERVER_ERROR' });
    } catch (e) {
      console.error('FTM accounts list: engine unreachable:', e.message);
      res.status(502).json({ ok: false, error: 'ENGINE_UNREACHABLE', message: 'Could not reach the FTM engine. Try again shortly.' });
    }
    return;
  }

  // Pass the body through untouched — the engine's own schema validates
  // it (and rejects unknown keys with 422), so this function doesn't
  // duplicate that logic or risk disagreeing with it.
  var body = req.body || {};

  try {
    var result = await callEngine('/api/v1/customer/accounts', {
      method: 'POST',
      body: body,
      authSubject: user.id,
      authEmail: user.email
    });

    if (result.ok) {
      // 202 Accepted, { ok, account_id, status, status_reason } — passed
      // straight through, nothing here to reshape.
      // The permanent record keeps that this member connected an account (owner 14 December 2026).
      try {
        const { createClient } = require('@supabase/supabase-js');
        await require('../../_lib/record').add(createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY), {
          kind: 'member', who: user.email, role: 'member', what: 'connect_account',
          target: String((body && body.account_number) || ''), detail: 'risk profile ' + String((body && body.risk_profile) || 'not given')
        });
      } catch (e) { console.error('record connect', e.message); }
      res.status(result.status).json(result.body);
      return;
    }

    var code = result.body && result.body.error;
    console.error('FTM connect-account: engine refused', result.status, code, 'for user', user.id, 'account', body && body.account_number, 'on', body && body.broker_server);
    var status = STATUS_FOR_CODE[code] || result.status || 500;
    var payload = { ok: false, error: code || 'INTERNAL_SERVER_ERROR', message: (result.body && typeof result.body.message === 'string') ? result.body.message.slice(0, 300) : undefined };
    if (result.body && result.body.issues) payload.issues = result.body.issues;
    // Deliberately no message field here — the browser maps codes to its
    // own wording (see FTM.remote.connectAccount), including the
    // privacy-safe rewording of ACCOUNT_ALREADY_CONNECTED. Passing the
    // engine's raw message through risks leaking phrasing we haven't
    // reviewed for that.
    res.status(status).json(payload);
  } catch (e) {
    console.error('FTM connect-account: engine unreachable:', e.message);
    res.status(502).json({ ok: false, error: 'ENGINE_UNREACHABLE', message: 'Could not reach the FTM engine. Try again shortly.' });
  }
};
