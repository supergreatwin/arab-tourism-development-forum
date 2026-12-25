# CASA databases

These migrations have independent targets. Use the designated organisation in Safari and confirm the full project name before running a file. Start with an empty application database. Never run both scripts on one project. There is no shared connection string, key or identity store. The browser must only use that project's publishable key. Never grant access based on an email match across projects.

## Reproducible build

From this directory, with Node 24, install the locked development tools and run the isolated tests.

```sh
npm ci --ignore-scripts
npm test
node build.mjs paid > ../../casa-paid.txt
node build.mjs public > ../../casa-public.txt
```

Use the paid output only in **Casa**. Use the public output only in **Casa Public**. The builder combines common.sql, one project-specific 001.sql and verify.sql in a single transaction, including grants, checks and an independent version row. If a statement fails, roll back the transaction before inspecting the target. A rerun or an attempt to mix targets fails closed. The dashboard SQL editor does not register these scripts as CLI migrations. Check casa_access.versions before any subsequent release. Do not put generated files into the Pages upload.

PGlite runs the PostgreSQL logic in memory with local stand-ins for Supabase Auth tables, sessions and claims. Hosted Auth, message delivery, web redirects and PostgREST still need separate tests. The browser cannot choose a role by changing a profile field. Public RPCs run as invoker. Internal privileged functions live outside the exposed schemas with a pinned search path, specific grants, and ownership or MFA administrator checks. Keep all casa_* schemas out of the Data API exposed schema list. The audit and decision logs store IDs and event names. Never put payment details, credentials, screenshots or notes in a ledger reference.

## Activation and access

- Initial state has no admins, users, packages, public intake approval or real records. An operator must independently verify an authorised user and enrol MFA before an owner enables their UUID in each project's private administrators table. Require a new AAL2 session. To withdraw access, disable the row immediately and revoke the user's Auth sessions. Never bootstrap admins from a claim supplied by a user.
- For Casa, the operator must approve each package and payment procedure. The paid project accepts no public signup. An administrator registers a pending application, submits it for verification, checks the independent ledger, records a unique decision reference and approves it. Only then issue the Auth invitation in Casa. Activation needs that same confirmed address and Auth UUID. Disputes and refunds suspend access. Revocations are final. A decision records an external event, never a charge or refund instruction. Document the approved resolution process before any disputed cases.
- Casa Public supports authenticated visitors. Do not enable intake until the responsible entity, notice, recipients, fields and retention schedule are approved. A notice acknowledgement never opts a visitor into marketing. Withdrawal stays available when intake is closed. Review due dates, stop downstream processing and apply the approved deletion procedure. A qualified lead needs separate current handoff permission. Recheck consent before manual transfer. Send only approved fields and the opaque reference to an authorised paid operator. Revoke stale referrals and reconcile withdrawals manually. Paid approval remains independent. Mark a conversion only after independent confirmation from the paid operator. There is no automated transfer, newsletter sync or automatic deletion job.
- The visitor and paid RPCs return no data for ordinary invalid sessions. Admin lists are suitable for a small pilot. Introduce pagination before opening high-volume intake. A business decision still needs a valid identity and recorded review. Never treat a web form, URL, upload or a browser success page as settlement.

## Recovery and verification

Record the project, version, date, operator and tested rollback plan for each release in the private register. Before storing data, separately back up both projects using the provider's documented logical export process, including an appropriate Auth and Storage recovery plan. Keep encrypted copies in separate restricted locations outside Git. Test restoration to isolated environments, check row counts and grants, and repeat the access tests before relying on backups. The empty schema can be reconstructed from source. This does not recover user accounts or any later data. If a live check fails, close intake and stop the integration. Prefer a corrective transaction on the same target. Never delete an occupied schema or restore one project into the other.

[Supabase backups](https://supabase.com/docs/guides/platform/backups) · [Row security](https://supabase.com/docs/guides/database/postgres/row-level-security) · [API grants](https://supabase.com/docs/guides/api/securing-your-api) · [Session validation](https://supabase.com/docs/guides/auth/sessions)

## Hosted follow-up

The visitor project uses Supabase's automatic row protection trigger. After public-001, apply `public/002.sql` to that project only. The script checks the event trigger, removes redundant client permissions, records public-002, and returns the final owner, trigger state and grants. Expect ensure_rls enabled (O) and both execute permissions false. Do not rerun the migrations on the installed projects. The paid project has no matching trigger.
