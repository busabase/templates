# Changelog

## 0.1.5 — 2026-12-21

- Sending works again on Busabase Cloud, which now reads Vault values by name. The sender asks once for the `SMTP_*` names it still needs instead of fetching every value, so a send no longer stops with `VAULT_RUNTIME_HTTP_405`. Servers from before named reads keep working through their older form.
- A missing name is reported as not configured after a single request; the sender never tries names one by one, because repeated misses pause the key's Vault reads. A paused key (`429`) stops with its own message.
- The setup guidance says where the four values go on Cloud: Account Settings → Vault → User defaults, because API keys cannot write the Vault there. `busabase-cli vault run` can inject them into the send command.

## 0.1.4 — 2026-12-16

- Read a bounded amount however many companies there are. Each list loads 100 companies, best match first, with a "load more" button; contacts are read only for the companies on screen; counts and the average match score come from the server.
- A number that can only be worked out from loaded rows says so.
- A link to a company that is not on a loaded page opens that company.
- The one-minute refresh pauses while the tab is hidden, catches up when it is shown, and keeps the pages already loaded.

## 0.1.1 — 2026-11-24

- Keep Vault runtime permission denials distinct from unsupported routes and missing SMTP configuration.
- Return safe status-based errors without echoing server response bodies.
- Update Cloud Vault setup guidance for supported scopes and the current settings UI. Site-generated keys require explicit Site bindings at every permission level.
- Preserve authorized ordinary Node reads, explicitly configured environment values and existing unsupported-route compatibility.
- Add four real loopback HTTP regressions. No email is sent by these tests.
