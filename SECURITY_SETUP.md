# Security setup

The application no longer keeps administrator, Telegram, or WhatsApp credentials in committed source files or browser storage.

## Required deployment variables

Copy the variable names from `.env.example` into the deployment environment. Use newly rotated credentials; do not reuse values that were previously committed.

- `ADMIN_USERNAME`
- `ADMIN_PASSWORD` (at least 12 characters)
- `ADMIN_SESSION_SECRET` (a dedicated, randomly generated secret)
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_TARGET_CHAT_ID`
- `WHATSAPP_INSTANCE_ID`
- `WHATSAPP_API_TOKEN`

The Telegram call integration variables and `WHATSAPP_GROUP_LINK` are optional and documented in `.env.example`.

## Required rotation

1. Revoke and regenerate the Telegram bot token through BotFather.
2. Revoke the exposed Telegram MTProto session and create a new session only if call integration is still required.
3. Rotate the WhatsApp provider API token and instance credentials.
4. Configure the new values in the deployment environment, then redeploy.
5. Treat old Git history and existing deployments as compromised until credentials have been rotated.

Local admin testing uses a browser-local account created on first login. Production login uses `/api/admin-auth` and the server environment only.

Before deploying the login upgrade, run the `admin_security_ips` transaction from `supabase_schema.sql` in the project's Supabase SQL editor. Set `SUPABASE_URL` and the server-only `SUPABASE_SERVICE_ROLE_KEY` (or `SUPABASE_KEY` with service-role privileges). IP enforcement and one-time recovery redemption are shared across server instances with this configuration. Configured database failures return a service-unavailable response. Without database configuration, the in-memory state and signed browser cookie provide best-effort enforcement. Blacklist management and replay protection in that mode are limited to the active server instance.

Configure both Telegram and SMTP for dual delivery. Set `ADMIN_EMAIL` to the security mailbox. Delivery falls back to `EMAIL_NOTIFICATION_TO`, then `SMTP_USER`, then `xukran123@gmail.com`. A verified code grants an administrator session.

> The login gate does not replace Supabase Row Level Security. Review RLS policies before treating database writes as fully protected.
