// Northwind Lending demo application (system under test).
// Server-rendered pages backed by PostgreSQL, plus health endpoints.
// Each customer signs in with their own email and password (stored as scrypt hashes).
// The session cookie is signed, so it cannot be edited to point at another customer.

const crypto = require('crypto');
const express = require('express');
const { Pool } = require('pg');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DATABASE_URL = process.env.DATABASE_URL;
const SESSION_COOKIE = 'nw_session';
const SESSION_SECRET = process.env.SESSION_SECRET || 'local-demo-session-secret';

const TERMS = [12, 24, 36, 48];
const MIN_AMOUNT = 500;
const MAX_AMOUNT = 25000;

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(express.static(path.join(__dirname, '..', 'public')));

const pool = new Pool({ connectionString: DATABASE_URL });

// ---------- helpers ----------

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sign(value) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(value).digest('hex');
}

// Cookie value: "<applicantId>.<signature>".
function createSessionValue(applicantId) {
  return `${applicantId}.${sign(String(applicantId))}`;
}

// Returns the signed-in applicant's id, or null when the cookie is missing or tampered with.
function sessionApplicantId(req) {
  const header = req.headers.cookie || '';
  const part = header
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${SESSION_COOKIE}=`));
  if (!part) return null;

  const [id, signature] = decodeURIComponent(part.slice(SESSION_COOKIE.length + 1)).split('.');
  if (!id || !signature) return null;
  const expected = Buffer.from(sign(id));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;

  const applicantId = Number(id);
  return Number.isInteger(applicantId) ? applicantId : null;
}

function hasSession(req) {
  return sessionApplicantId(req) !== null;
}

// Format: scrypt$<saltHex>$<hashHex>
function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored).split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const given = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

function money(value) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value));
}

function dateText(value) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const STATUS_LABELS = {
  SUBMITTED: { label: 'Submitted', cls: 'submitted' },
  MANUAL_REVIEW: { label: 'In review', cls: 'review' },
  APPROVED: { label: 'Approved', cls: 'approved' },
  DECLINED: { label: 'Declined', cls: 'declined' },
  OPEN: { label: 'Open', cls: 'review' },
  PAYMENT_PLAN: { label: 'Payment plan', cls: 'review' },
  CLOSED: { label: 'Closed', cls: 'submitted' },
};

function statusBadge(status) {
  const s = STATUS_LABELS[status] || { label: status, cls: 'submitted' };
  return `<span class="badge badge-${s.cls}" data-testid="status-badge">${escapeHtml(s.label)}</span>`;
}

// Shared page shell: head, stylesheets, top bar (when signed in) and body.
function layout({ title, body, signedIn = false, active = '' }) {
  const links = [
    ['dashboard', '/dashboard', 'Dashboard'],
    ['apply', '/apply', 'Apply'],
    ['applications', '/applications', 'Applications'],
    ['payments', '/payments', 'Payments'],
    ['collections', '/collections', 'Collections'],
  ];
  const nav = signedIn
    ? `<nav class="nav" aria-label="Main">
         ${links
           .map(([key, href, label]) => `<a href="${href}" class="${active === key ? 'active' : ''}">${label}</a>`)
           .join('\n         ')}
         <a href="/logout">Sign out</a>
       </nav>`
    : '';
  const topbar = signedIn
    ? `<header class="topbar">
         <a href="/dashboard" class="brand"><span class="brand-mark">N</span>Northwind Lending</a>
         ${nav}
       </header>`
    : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | Northwind Lending</title>
  <link rel="stylesheet" href="/styles.css">
  <link rel="stylesheet" href="/pages.css">
</head>
<body>
${topbar}
${body}
</body>
</html>`;
}

function sendPage(res, status, options) {
  res.status(status).type('html').send(layout(options));
}

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// Wraps a handler so anonymous users go to /login and async errors reach the error handler.
// The handler receives the signed-in applicant as req.applicantId.
function requireSession(handler) {
  return async (req, res, next) => {
    const applicantId = sessionApplicantId(req);
    if (applicantId === null) {
      return res.redirect('/login');
    }
    req.applicantId = applicantId;
    try {
      await handler(req, res, next);
    } catch (err) {
      next(err);
    }
  };
}

// ---------- data access ----------

// Takes one parameter: the applicant id ($1).
const APPLICATIONS_SQL = `
  SELECT la.id, la.amount_requested, la.term_months, la.status, la.created_at, a.full_name
  FROM loan_applications la
  JOIN applicants a ON a.id = la.applicant_id
  WHERE la.applicant_id = $1
  ORDER BY la.created_at DESC, la.id DESC`;

// Approved loans of one applicant, with what has been paid so far and what is still outstanding (principal only).
async function getApprovedLoans(applicantId) {
  const { rows } = await pool.query(
    `
    SELECT la.id, la.amount_requested, la.term_months,
           COALESCE(SUM(p.amount), 0) AS paid
    FROM loan_applications la
    LEFT JOIN payments p ON p.application_id = la.id
    WHERE la.status = 'APPROVED' AND la.applicant_id = $1
    GROUP BY la.id
    ORDER BY la.id`,
    [applicantId]
  );
  return rows.map((r) => ({
    id: r.id,
    amount: Number(r.amount_requested),
    termMonths: r.term_months,
    paid: Number(r.paid),
    outstanding: Number(r.amount_requested) - Number(r.paid),
  }));
}

// ---------- shared view fragments ----------

function applicationsTable(rows) {
  if (rows.length === 0) {
    return '<div class="empty">No applications yet. <a href="/apply">Apply for a loan</a>.</div>';
  }
  const body = rows
    .map(
      (a) => `<tr>
        <td><a href="/applications/${a.id}">NW-${String(a.id).padStart(5, '0')}</a></td>
        <td>${escapeHtml(a.full_name)}</td>
        <td>${money(a.amount_requested)}</td>
        <td>${a.term_months} months</td>
        <td>${dateText(a.created_at)}</td>
        <td>${statusBadge(a.status)}</td>
      </tr>`
    )
    .join('\n');
  return `<div class="table-wrap"><table data-testid="applications-table">
    <thead><tr><th>Reference</th><th>Applicant</th><th>Amount</th><th>Term</th><th>Submitted</th><th>Status</th></tr></thead>
    <tbody>${body}</tbody>
  </table></div>`;
}

// ---------- health ----------

// Liveness: the process is up. Does not check dependencies.
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Readiness: the process can reach its database.
app.get('/health/db', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'reachable' });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'unreachable', message: err.message });
  }
});

// ---------- sign in ----------

function loginPage(errorMessage) {
  const alert = errorMessage
    ? `<div class="alert" role="alert" data-testid="login-error">${escapeHtml(errorMessage)}</div>`
    : '';
  return layout({
    title: 'Sign in',
    body: `<div class="login-wrap">
  <section class="login-brand">
    <div class="brand" style="margin-bottom:2rem"><span class="brand-mark">N</span>Northwind Lending</div>
    <h2>Personal loans, decided in minutes.</h2>
    <p>Apply online, track your application and manage your payments in one place.</p>
  </section>
  <section class="login-panel">
    <div class="login-card">
      <h1>Sign in</h1>
      <p class="muted">Welcome back. Enter your details to continue.</p>
      ${alert}
      <form class="stack" method="post" action="/login" data-testid="login-form">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" required>

        <label for="password">Password</label>
        <input id="password" name="password" type="password" required>

        <button class="btn" type="submit">Sign in</button>
      </form>
    </div>
  </section>
</div>`,
  });
}

app.get('/', (req, res) => {
  res.redirect('/login');
});

app.get('/login', (req, res) => {
  res.type('html').send(loginPage());
});

app.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const { rows } = await pool.query('SELECT id, password_hash FROM applicants WHERE email = $1', [email]);
    const account = rows[0];

    if (account && verifyPassword(password, account.password_hash)) {
      res.cookie(SESSION_COOKIE, createSessionValue(account.id), { httpOnly: true, sameSite: 'lax' });
      return res.redirect('/dashboard');
    }
    res.status(401).type('html').send(loginPage('Invalid email or password'));
  } catch (err) {
    next(err);
  }
});

app.get('/logout', (req, res) => {
  res.clearCookie(SESSION_COOKIE);
  res.redirect('/login');
});

// ---------- dashboard ----------

app.get(
  '/dashboard',
  requireSession(async (req, res) => {
    const applicantId = req.applicantId;
    const [account, loans, counts, paid, credit, recent] = await Promise.all([
      pool.query('SELECT full_name FROM applicants WHERE id = $1', [applicantId]),
      getApprovedLoans(applicantId),
      pool.query(
        'SELECT status, COUNT(*)::int AS n FROM loan_applications WHERE applicant_id = $1 GROUP BY status',
        [applicantId]
      ),
      pool.query(
        `SELECT COALESCE(SUM(p.amount), 0) AS total, COUNT(*)::int AS n
         FROM payments p
         JOIN loan_applications la ON la.id = p.application_id
         WHERE la.applicant_id = $1`,
        [applicantId]
      ),
      pool.query(
        `SELECT c.score, c.created_at
         FROM credit_report_summary c
         JOIN loan_applications la ON la.id = c.application_id
         WHERE la.applicant_id = $1
         ORDER BY c.created_at DESC LIMIT 1`,
        [applicantId]
      ),
      pool.query(`${APPLICATIONS_SQL} LIMIT 5`, [applicantId]),
    ]);
    const firstName = account.rows[0].full_name.split(' ')[0];

    const byStatus = Object.fromEntries(counts.rows.map((r) => [r.status, r.n]));
    const inReview = (byStatus.SUBMITTED || 0) + (byStatus.MANUAL_REVIEW || 0);
    const outstanding = loans.reduce((sum, l) => sum + l.outstanding, 0);
    const latest = credit.rows[0];

    const stats = [
      { label: 'Active loans', value: String(loans.length), sub: `${inReview} application(s) in review` },
      { label: 'Principal outstanding', value: money(outstanding), sub: `Across ${loans.length} loan(s)` },
      { label: 'Payments made', value: money(paid.rows[0].total), sub: `${paid.rows[0].n} payment(s)` },
      {
        label: 'Latest credit score',
        value: latest ? String(latest.score) : '—',
        sub: latest ? `Checked ${dateText(latest.created_at)}` : 'No credit check yet',
      },
    ];

    sendPage(res, 200, {
      title: 'Dashboard',
      signedIn: true,
      active: 'dashboard',
      body: `<main class="container">
  <section class="hero">
    <h1 data-testid="welcome-heading">Welcome back, ${escapeHtml(firstName)}</h1>
    <p>Here is a summary of your loans and applications.</p>
    <a class="btn btn-ghost" href="/apply">Apply for a loan</a>
  </section>

  <section class="grid-4">
    ${stats
      .map(
        (s) => `<div class="card">
      <div class="stat-label">${escapeHtml(s.label)}</div>
      <div class="stat-value">${escapeHtml(s.value)}</div>
      <div class="stat-sub">${escapeHtml(s.sub)}</div>
    </div>`
      )
      .join('\n    ')}
  </section>

  <section class="grid-2">
    <div class="card">
      <h2>Recent applications</h2>
      ${applicationsTable(recent.rows)}
      <p style="margin-top:1rem"><a href="/applications">View all applications</a></p>
    </div>

    <div class="card">
      <h2>Quick actions</h2>
      <p class="stat-sub">Start a new application or manage your account.</p>
      <div class="quick-actions">
        <a class="btn" href="/apply">Apply for a loan</a>
        <a class="btn btn-outline" href="/payments">Make a payment</a>
        <a class="btn btn-outline" href="/collections">View collections</a>
      </div>
    </div>
  </section>
</main>`,
    });
  })
);

// ---------- apply for a loan ----------

function validateApplication(body) {
  const values = {
    full_name: String(body.full_name || '').trim(),
    national_id: String(body.national_id || '').trim().toUpperCase(),
    date_of_birth: String(body.date_of_birth || ''),
    amount: String(body.amount || '').trim(),
    term_months: String(body.term_months || ''),
  };
  const errors = {};

  if (!values.full_name) {
    errors.full_name = 'Enter your full name.';
  }
  if (!/^NW-\d{3}-\d{3}-\d{3}$/.test(values.national_id)) {
    errors.national_id = 'Use the format NW-123-456-789.';
  }
  const dob = new Date(values.date_of_birth);
  if (!values.date_of_birth || Number.isNaN(dob.getTime())) {
    errors.date_of_birth = 'Enter a valid date of birth.';
  } else {
    const eighteenth = Date.UTC(dob.getUTCFullYear() + 18, dob.getUTCMonth(), dob.getUTCDate());
    if (eighteenth > Date.now()) {
      errors.date_of_birth = 'You must be at least 18 years old.';
    }
  }
  const amount = Number(values.amount);
  if (!Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
    errors.amount = `Enter a whole amount between ${money(MIN_AMOUNT)} and ${money(MAX_AMOUNT)}.`;
  }
  if (!TERMS.includes(Number(values.term_months))) {
    errors.term_months = 'Choose a term from the list.';
  }
  return { values, errors };
}

function applyPage(values = {}, errors = {}) {
  const field = (name) => (errors[name] ? `<span class="field-error" data-testid="error-${name}">${escapeHtml(errors[name])}</span>` : '');
  const invalid = (name) => (errors[name] ? 'true' : 'false');
  const termOptions = TERMS.map(
    (t) => `<option value="${t}" ${Number(values.term_months) === t ? 'selected' : ''}>${t} months</option>`
  ).join('');

  return layout({
    title: 'Apply for a loan',
    signedIn: true,
    active: 'apply',
    body: `<main class="container">
  <div class="page-head">
    <div>
      <h1>Apply for a personal loan</h1>
      <p>Amounts from ${money(MIN_AMOUNT)} to ${money(MAX_AMOUNT)}. Takes about two minutes.</p>
    </div>
  </div>
  <section class="card" style="max-width:760px">
    <form class="form-grid" method="post" action="/apply" data-testid="apply-form" novalidate>
      <div class="field full">
        <label for="full_name">Full name</label>
        <input id="full_name" name="full_name" type="text" value="${escapeHtml(values.full_name)}" aria-invalid="${invalid('full_name')}">
        ${field('full_name')}
      </div>

      <div class="field">
        <label for="national_id">National ID</label>
        <input id="national_id" name="national_id" type="text" placeholder="NW-123-456-789" value="${escapeHtml(values.national_id)}" aria-invalid="${invalid('national_id')}">
        ${field('national_id')}
      </div>

      <div class="field">
        <label for="date_of_birth">Date of birth</label>
        <input id="date_of_birth" name="date_of_birth" type="date" value="${escapeHtml(values.date_of_birth)}" aria-invalid="${invalid('date_of_birth')}">
        ${field('date_of_birth')}
      </div>

      <div class="field">
        <label for="amount">Loan amount (USD)</label>
        <input id="amount" name="amount" type="number" min="${MIN_AMOUNT}" max="${MAX_AMOUNT}" step="1" value="${escapeHtml(values.amount)}" aria-invalid="${invalid('amount')}">
        ${field('amount')}
      </div>

      <div class="field">
        <label for="term_months">Term</label>
        <select id="term_months" name="term_months" aria-invalid="${invalid('term_months')}">
          <option value="">Choose a term</option>
          ${termOptions}
        </select>
        ${field('term_months')}
      </div>

      <div class="full form-actions">
        <button class="btn" type="submit">Submit application</button>
        <a href="/dashboard">Cancel</a>
      </div>
    </form>
  </section>
</main>`,
  });
}

app.get(
  '/apply',
  requireSession(async (req, res) => {
    res.type('html').send(applyPage());
  })
);

app.post(
  '/apply',
  requireSession(async (req, res) => {
    const { values, errors } = validateApplication(req.body);

    // The application belongs to the signed-in customer, so the national ID must be theirs.
    const account = await pool.query('SELECT national_id FROM applicants WHERE id = $1', [req.applicantId]);
    if (values.national_id !== account.rows[0].national_id) {
      errors.national_id = 'Use the national ID on your account.';
    }
    if (Object.keys(errors).length > 0) {
      return res.status(400).type('html').send(applyPage(values, errors));
    }

    const application = await pool.query(
      `INSERT INTO loan_applications (applicant_id, amount_requested, term_months)
       VALUES ($1, $2, $3)
       RETURNING id`,
      [req.applicantId, Number(values.amount), Number(values.term_months)]
    );
    const applicationId = application.rows[0].id;

    // Ask the credit bureau, then record the result and the decision in one transaction.
    const report = await fetchCreditReport(values.national_id);
    const status = decideApplication(report);
    await saveDecision(applicationId, report, status);

    res.redirect(`/applications/${applicationId}?submitted=1`);
  })
);

// ---------- credit bureau and decision ----------

const BUREAU_URL = process.env.BUREAU_URL || 'http://localhost:3001';
const BUREAU_TIMEOUT_MS = 3000;

// Returns the bureau report, or null when the bureau is slow, down or returns an error.
async function fetchCreditReport(nationalId) {
  try {
    const response = await fetch(`${BUREAU_URL}/credit-reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nationalId }),
      signal: AbortSignal.timeout(BUREAU_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

// The business rules. An OFAC hit never auto-approves.
function decideApplication(report) {
  if (!report) return 'MANUAL_REVIEW';            // bureau unavailable or timed out
  if (report.ofacHit) return 'MANUAL_REVIEW';     // sanctions match: a person must look at it
  if (report.score === null) return 'MANUAL_REVIEW'; // thin file: no score to judge
  if (report.score >= 650) return 'APPROVED';
  if (report.score < 600) return 'DECLINED';
  return 'MANUAL_REVIEW';
}

async function saveDecision(applicationId, report, status) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    if (report) {
      await client.query(
        `INSERT INTO credit_report_summary (application_id, bureau, score, ofac_hit, exceptions)
         VALUES ($1, $2, $3, $4, $5)`,
        [applicationId, report.bureau, report.score, report.ofacHit, report.exceptions]
      );
    }
    await client.query('UPDATE loan_applications SET status = $1 WHERE id = $2', [status, applicationId]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ---------- applications ----------

app.get(
  '/applications',
  requireSession(async (req, res) => {
    const { rows } = await pool.query(APPLICATIONS_SQL, [req.applicantId]);
    sendPage(res, 200, {
      title: 'Applications',
      signedIn: true,
      active: 'applications',
      body: `<main class="container">
  <div class="page-head">
    <div>
      <h1>Your applications</h1>
      <p>Every loan application, with its current status.</p>
    </div>
    <a class="btn" href="/apply">Apply for a loan</a>
  </div>
  <section class="card">${applicationsTable(rows)}</section>
</main>`,
    });
  })
);

app.get(
  '/applications/:id',
  requireSession(async (req, res, next) => {
    const id = parseId(req.params.id);
    if (!id) return next();

    const found = await pool.query(
      `SELECT la.*, a.full_name, a.national_id, a.date_of_birth
       FROM loan_applications la
       JOIN applicants a ON a.id = la.applicant_id
       WHERE la.id = $1 AND la.applicant_id = $2`,
      [id, req.applicantId]
    );
    if (found.rows.length === 0) return next();
    const loan = found.rows[0];

    const [credit, payments] = await Promise.all([
      pool.query('SELECT * FROM credit_report_summary WHERE application_id = $1', [id]),
      pool.query('SELECT amount, paid_at FROM payments WHERE application_id = $1 ORDER BY paid_at DESC', [id]),
    ]);
    const c = credit.rows[0];
    const paidTotal = payments.rows.reduce((sum, p) => sum + Number(p.amount), 0);

    const creditCard = c
      ? `<dl class="detail-grid detail" data-testid="credit-summary">
          <div><dt>Bureau</dt><dd>${escapeHtml(c.bureau)}</dd></div>
          <div><dt>Score</dt><dd data-testid="credit-score">${c.score ?? '—'}</dd></div>
          <div><dt>OFAC check</dt><dd>${c.ofac_hit ? 'Hit: manual review' : 'No hit'}</dd></div>
          <div><dt>Checked</dt><dd>${dateText(c.created_at)}</dd></div>
          <div style="grid-column:1/-1"><dt>Exceptions</dt><dd>${escapeHtml(c.exceptions || 'None')}</dd></div>
        </dl>`
      : '<p class="muted" data-testid="credit-pending">No credit check on file for this application yet.</p>';

    const loanSection =
      loan.status === 'APPROVED'
        ? `<div class="card">
            <h2>Repayment</h2>
            <dl class="detail-grid detail">
              <div><dt>Approved amount</dt><dd>${money(loan.amount_requested)}</dd></div>
              <div><dt>Paid so far</dt><dd>${money(paidTotal)}</dd></div>
              <div><dt>Principal outstanding</dt><dd>${money(Number(loan.amount_requested) - paidTotal)}</dd></div>
            </dl>
            <p style="margin-top:1rem"><a class="btn btn-small" href="/payments">Make a payment</a></p>
          </div>`
        : '';

    const notice = req.query.submitted
      ? '<div class="alert-success" role="status">Application submitted. Its status will update here.</div>'
      : '';

    sendPage(res, 200, {
      title: `Application NW-${String(id).padStart(5, '0')}`,
      signedIn: true,
      active: 'applications',
      body: `<main class="container">
  ${notice}
  <div class="page-head">
    <div>
      <h1 data-testid="application-heading">Application NW-${String(id).padStart(5, '0')}</h1>
      <p>${escapeHtml(loan.full_name)} · submitted ${dateText(loan.created_at)}</p>
    </div>
    ${statusBadge(loan.status)}
  </div>

  <div class="stack-gap">
    <div class="two-col">
      <div class="card">
        <h2>Loan details</h2>
        <dl class="detail-grid detail">
          <div><dt>Amount requested</dt><dd>${money(loan.amount_requested)}</dd></div>
          <div><dt>Term</dt><dd>${loan.term_months} months</dd></div>
          <div><dt>Status</dt><dd>${escapeHtml(STATUS_LABELS[loan.status]?.label || loan.status)}</dd></div>
        </dl>
      </div>
      <div class="card">
        <h2>Applicant</h2>
        <dl class="detail-grid detail">
          <div><dt>Name</dt><dd>${escapeHtml(loan.full_name)}</dd></div>
          <div><dt>National ID</dt><dd>${escapeHtml(loan.national_id)}</dd></div>
        </dl>
      </div>
    </div>

    <div class="card">
      <h2>Credit check</h2>
      ${creditCard}
    </div>

    ${loanSection}
  </div>
</main>`,
    });
  })
);

// ---------- payments ----------

function paymentsPage({ loans, history, values = {}, errors = {}, notice = '' }) {
  const options = loans
    .map(
      (l) =>
        `<option value="${l.id}" ${String(values.loan_id) === String(l.id) ? 'selected' : ''}>NW-${String(l.id).padStart(5, '0')} · ${money(l.outstanding)} outstanding</option>`
    )
    .join('');
  const loanError = errors.loan_id ? `<span class="field-error">${escapeHtml(errors.loan_id)}</span>` : '';
  const amountError = errors.amount ? `<span class="field-error">${escapeHtml(errors.amount)}</span>` : '';

  const form =
    loans.length === 0
      ? '<div class="empty">You have no loans with an outstanding balance.</div>'
      : `<form class="stack-gap" method="post" action="/payments" data-testid="payment-form" novalidate>
          <div class="field">
            <label for="loan_id">Loan</label>
            <select id="loan_id" name="loan_id" aria-invalid="${errors.loan_id ? 'true' : 'false'}">
              <option value="">Choose a loan</option>${options}
            </select>
            ${loanError}
          </div>
          <div class="field">
            <label for="amount">Payment amount (USD)</label>
            <input id="amount" name="amount" type="number" min="1" step="0.01" value="${escapeHtml(values.amount || '')}" aria-invalid="${errors.amount ? 'true' : 'false'}">
            ${amountError}
          </div>
          <div class="form-actions"><button class="btn" type="submit">Make payment</button></div>
        </form>`;

  const rows = history
    .map(
      (p) => `<tr>
        <td>${dateText(p.paid_at)}</td>
        <td><a href="/applications/${p.application_id}">NW-${String(p.application_id).padStart(5, '0')}</a></td>
        <td>${money(p.amount)}</td>
      </tr>`
    )
    .join('');
  const historyTable = history.length
    ? `<div class="table-wrap"><table data-testid="payments-table">
         <thead><tr><th>Date</th><th>Loan</th><th>Amount</th></tr></thead>
         <tbody>${rows}</tbody>
       </table></div>`
    : '<div class="empty">No payments yet.</div>';

  return layout({
    title: 'Payments',
    signedIn: true,
    active: 'payments',
    body: `<main class="container">
  <div class="page-head">
    <div>
      <h1>Payments</h1>
      <p>Make a payment towards an approved loan, and see your payment history.</p>
    </div>
  </div>
  ${notice}
  <div class="two-col">
    <section class="card"><h2>Make a payment</h2>${form}</section>
    <section class="card"><h2>Payment history</h2>${historyTable}</section>
  </div>
</main>`,
  });
}

async function paymentsHistory(applicantId) {
  const { rows } = await pool.query(
    `
    SELECT p.application_id, p.amount, p.paid_at
    FROM payments p
    JOIN loan_applications la ON la.id = p.application_id
    WHERE la.applicant_id = $1
    ORDER BY p.paid_at DESC, p.id DESC
    LIMIT 20`,
    [applicantId]
  );
  return rows;
}

app.get(
  '/payments',
  requireSession(async (req, res) => {
    const [loans, history] = await Promise.all([getApprovedLoans(req.applicantId), paymentsHistory(req.applicantId)]);
    const payable = loans.filter((l) => l.outstanding > 0);
    const notice = req.query.paid
      ? '<div class="alert-success" role="status">Payment received. Thank you.</div>'
      : '';
    res.type('html').send(paymentsPage({ loans: payable, history, notice }));
  })
);

app.post(
  '/payments',
  requireSession(async (req, res) => {
    const values = { loan_id: String(req.body.loan_id || ''), amount: String(req.body.amount || '').trim() };
    const errors = {};
    const loans = (await getApprovedLoans(req.applicantId)).filter((l) => l.outstanding > 0);
    const loan = loans.find((l) => String(l.id) === values.loan_id);
    const amount = Number(values.amount);

    if (!loan) {
      errors.loan_id = 'Choose a loan with an outstanding balance.';
    }
    if (!values.amount || !Number.isFinite(amount) || amount <= 0) {
      errors.amount = 'Enter an amount greater than zero.';
    } else if (loan && amount > loan.outstanding) {
      errors.amount = `The amount is more than the outstanding balance (${money(loan.outstanding)}).`;
    }

    if (Object.keys(errors).length > 0) {
      const history = await paymentsHistory(req.applicantId);
      return res.status(400).type('html').send(paymentsPage({ loans, history, values, errors }));
    }

    await pool.query('INSERT INTO payments (application_id, amount) VALUES ($1, $2)', [loan.id, amount]);
    res.redirect('/payments?paid=1');
  })
);

// ---------- collections ----------

app.get(
  '/collections',
  requireSession(async (req, res) => {
    const { rows } = await pool.query(
      `
      SELECT ca.id, ca.status, ca.balance, ca.opened_at, ca.application_id
      FROM collection_accounts ca
      JOIN loan_applications la ON la.id = ca.application_id
      WHERE la.applicant_id = $1
      ORDER BY ca.opened_at DESC, ca.id DESC`,
      [req.applicantId]
    );

    const table =
      rows.length === 0
        ? '<div class="empty" data-testid="collections-empty">You have no accounts in collections.</div>'
        : `<div class="table-wrap"><table data-testid="collections-table">
            <thead><tr><th>Account</th><th>Loan</th><th>Balance</th><th>Status</th><th>Opened</th></tr></thead>
            <tbody>${rows
              .map(
                (c) => `<tr>
                  <td>CA-${String(c.id).padStart(5, '0')}</td>
                  <td><a href="/applications/${c.application_id}">NW-${String(c.application_id).padStart(5, '0')}</a></td>
                  <td>${money(c.balance)}</td>
                  <td>${statusBadge(c.status)}</td>
                  <td>${dateText(c.opened_at)}</td>
                </tr>`
              )
              .join('')}</tbody>
          </table></div>`;

    sendPage(res, 200, {
      title: 'Collections',
      signedIn: true,
      active: 'collections',
      body: `<main class="container">
  <div class="page-head">
    <div>
      <h1>Collections</h1>
      <p>Accounts that have fallen behind on repayment, and their current status.</p>
    </div>
  </div>
  <section class="card">${table}</section>
</main>`,
    });
  })
);

// ---------- JSON API (bearer token) ----------

const TOKEN_TTL_SECONDS = 60 * 60;

// Token format: "<applicantId>.<expiresAtUnix>.<signature>". The signature covers an "api:" prefix,
// so a session cookie can never be used as a token, and the reverse.
function createApiToken(applicantId) {
  const payload = `${applicantId}.${Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS}`;
  return `${payload}.${sign(`api:${payload}`)}`;
}

function applicantFromApiToken(req) {
  const match = /^Bearer (.+)$/.exec(req.headers.authorization || '');
  if (!match) return null;

  const [id, expires, signature] = match[1].split('.');
  if (!id || !expires || !signature) return null;
  const expected = Buffer.from(sign(`api:${id}.${expires}`));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  if (Number(expires) < Math.floor(Date.now() / 1000)) return null;

  return Number(id);
}

function requireApiToken(handler) {
  return async (req, res, next) => {
    const applicantId = applicantFromApiToken(req);
    if (applicantId === null) {
      return res.status(401).json({ error: 'Missing or invalid token' });
    }
    req.applicantId = applicantId;
    try {
      await handler(req, res, next);
    } catch (err) {
      next(err);
    }
  };
}

// API shape of one application: camelCase, numbers for money, ISO dates.
function applicationJson(row) {
  return {
    id: row.id,
    reference: `NW-${String(row.id).padStart(5, '0')}`,
    amountRequested: Number(row.amount_requested),
    termMonths: row.term_months,
    status: row.status,
    submittedAt: new Date(row.created_at).toISOString(),
  };
}

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const { rows } = await pool.query('SELECT id, password_hash FROM applicants WHERE email = $1', [email]);
    const account = rows[0];
    if (!account || !verifyPassword(password, account.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    res.json({ token: createApiToken(account.id), tokenType: 'Bearer', expiresIn: TOKEN_TTL_SECONDS });
  } catch (err) {
    next(err);
  }
});

app.get(
  '/api/applications',
  requireApiToken(async (req, res) => {
    const { rows } = await pool.query(APPLICATIONS_SQL, [req.applicantId]);
    res.json(rows.map(applicationJson));
  })
);

app.get(
  '/api/applications/:id',
  requireApiToken(async (req, res) => {
    // Another customer's application looks the same as a missing one: 404.
    const id = parseId(req.params.id) ?? -1;
    const { rows } = await pool.query(
      `SELECT id, amount_requested, term_months, status, created_at
       FROM loan_applications
       WHERE id = $1 AND applicant_id = $2`,
      [id, req.applicantId]
    );
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Application not found' });
    }
    res.json(applicationJson(rows[0]));
  })
);

app.post(
  '/api/applications',
  requireApiToken(async (req, res) => {
    const { amountRequested, termMonths } = req.body;
    const fields = {};
    if (!Number.isInteger(amountRequested) || amountRequested < MIN_AMOUNT || amountRequested > MAX_AMOUNT) {
      fields.amountRequested = `Must be a whole number between ${MIN_AMOUNT} and ${MAX_AMOUNT}`;
    }
    if (!TERMS.includes(termMonths)) {
      fields.termMonths = `Must be one of ${TERMS.join(', ')}`;
    }
    if (Object.keys(fields).length > 0) {
      return res.status(400).json({ error: 'Validation failed', fields });
    }

    const { rows } = await pool.query(
      `INSERT INTO loan_applications (applicant_id, amount_requested, term_months)
       VALUES ($1, $2, $3)
       RETURNING id, amount_requested, term_months, status, created_at`,
      [req.applicantId, amountRequested, termMonths]
    );
    res.status(201).location(`/api/applications/${rows[0].id}`).json(applicationJson(rows[0]));
  })
);

// Unknown API routes get a JSON 404, not the HTML page.
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ---------- errors ----------

// Styled 404 for any unknown URL.
app.use((req, res) => {
  const signedIn = hasSession(req);
  sendPage(res, 404, {
    title: 'Page not found',
    signedIn,
    body: `<main class="container">
  <section class="card" style="text-align:center;padding:3rem 2rem;">
    <div class="stat-label">Error 404</div>
    <h1 data-testid="not-found-heading" style="margin-top:0.5rem;">We couldn't find that page</h1>
    <p class="stat-sub" style="font-size:1rem;margin-bottom:1.5rem;">The link may be broken or the page may have moved.</p>
    <a class="btn" href="${signedIn ? '/dashboard' : '/login'}">Back to ${signedIn ? 'dashboard' : 'sign in'}</a>
  </section>
</main>`,
  });
});

// Styled 500 for unexpected errors (for example, the database is down).
app.use((err, req, res, next) => {
  console.error(err);
  sendPage(res, 500, {
    title: 'Something went wrong',
    signedIn: hasSession(req),
    body: `<main class="container">
  <section class="card" style="text-align:center;padding:3rem 2rem;">
    <div class="stat-label">Error 500</div>
    <h1 data-testid="server-error-heading" style="margin-top:0.5rem;">Something went wrong</h1>
    <p class="stat-sub" style="font-size:1rem;margin-bottom:1.5rem;">Please try again in a moment.</p>
    <a class="btn" href="/dashboard">Back to dashboard</a>
  </section>
</main>`,
  });
});

app.listen(PORT, () => {
  console.log(`Northwind app listening on port ${PORT}`);
});
