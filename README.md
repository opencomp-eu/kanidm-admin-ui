# Kanidm Admin UI

A lightweight web admin console for managing a [Kanidm](https://kanidm.com/) identity provider. Built for small VPS/homelab deployments.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/home-dark.png">
  <img alt="The home page: quick actions, key numbers and suggested housekeeping" src="docs/screenshots/home-light.png">
</picture>

<table>
  <tr>
    <td width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/people-dark.png">
        <img alt="People: everyone with an account, with their groups and status" src="docs/screenshots/people-light.png">
      </picture>
    </td>
    <td width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/person-dark.png">
        <img alt="A person's page: groups, the apps they can use, sign-in methods and offboarding" src="docs/screenshots/person-light.png">
      </picture>
    </td>
    <td width="33%">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/groups-dark.png">
        <img alt="Groups: teams with their members and the apps they give access to" src="docs/screenshots/groups-light.png">
      </picture>
    </td>
  </tr>
  <tr>
    <td align="center">People</td>
    <td align="center">A person</td>
    <td align="center">Groups</td>
  </tr>
</table>

Screenshots show fictional demo data. The UI follows the system's light or dark theme.

## Features

Designed so non-technical admins (for example HR) can manage accounts without knowing Kanidm.

- **Home**: search, quick actions (add a person, send a sign-in link, offboard, create a group),
  key numbers and suggested housekeeping (people without groups or email, apps nobody can use, ...)
- **People**: guided "add a person" flow (details → groups or "same access as a colleague" →
  ready-to-send setup message), edit details, sign-in status, suspend/restore, delete
- **Groups**: create with members, edit descriptions, manage members; Kanidm's built-in groups are
  hidden by default
- **Apps (OAuth2)**: connect apps and choose which groups can sign in to each
- **Languages**: English, Danish and Italian, picked from the sidebar (defaults to the browser's
  language and is remembered per browser)
- **Authentication**: OIDC login via Kanidm (or dev-mode bypass)
- **Single container**: React frontend compiled into the Rust backend

## Architecture

```
Browser → Kanidm Admin UI (Rust + React) → Kanidm REST API
                ↕
          OIDC (Kanidm)
```

- **Backend**: Axum (Rust) serving API routes and static files
- **Frontend**: React SPA compiled to `/static`
- **Auth**: OIDC via Kanidm; admin session via encrypted cookie
- **Data**: Kanidm is the sole source of truth (no database)
- **Credentials**: Service account API token stays server-side only

## Kanidm Configuration

### 1. Create a service account

```bash
kanidm service account create admin_ui_svc "Admin UI Service Account"
```

### 2. Grant admin permissions

The service account needs explicit permission to manage persons, groups, and OAuth2.
Kanidm uses a delegated administration model — permissions are granted via group membership.

**Recommended (broad admin access):**

```bash
kanidm group add_member idm_admins admin_panel
```

**Scoped (principle of least privilege):**

```bash
kanidm group add_member idm_person_manage admin_panel
kanidm group add_member idm_group_manage admin_panel
kanidm group add_member idm_oauth2_manage admin_panel
```

> **Important:** Without these group memberships, the service account can authenticate
> but Kanidm will deny all search/read/create/modify operations. You'll see
> "denied - no entries were released" in the Kanidm logs.

### 3. Generate an API token

```bash
kanidm service account api_token generate admin_ui_svc "admin-ui-token" --readwrite
```

Save the generated token — it won't be shown again.

### 4. Register the admin UI as an OAuth2 client

```bash
kanidm oauth2 create_basic kanidm_admin_ui "Kanidm Admin UI" \
  http://localhost:8080

kanidm oauth2 update_scope_map kanidm_admin_ui idm_admin openid profile email
```

Configure the admin UI with the **per-client OIDC issuer**:

```
OIDC_ISSUER_URL=https://<kanidm-origin>/oauth2/openid/kanidm_admin_ui
```

e.g. `https://kanidm.example.com:8443/oauth2/openid/kanidm_admin_ui`. The
backend validates this shape at startup — it must match Kanidm's per-client
issuer exactly, since it is checked against the `iss` claim of returned
id_tokens.

## Required Environment Variables

| Variable | Required | Description |
|---|---|---|
| `KANIDM_URL` | Yes | Kanidm server URL (e.g. `https://kanidm.example.com:8443`) |
| `KANIDM_API_TOKEN` | Yes | Service account API token |
| `KANIDM_PUBLIC_URL` | No | Browser-facing Kanidm URL for user-facing links such as password resets (defaults to `KANIDM_URL`) |
| `KANIDM_TLS_CA_FILE` | No | PEM file with a CA certificate to trust in addition to public roots (for self-signed Kanidm certs) |
| `EXTERNAL_URL` | Yes | Public URL of this admin UI (for OIDC callback) |
| `LISTEN_ADDR` | No | Listen address (default: `0.0.0.0:8080`) |
| `COOKIE_SECRET` | No | Base64-encoded 32-byte secret for session encryption |
| `OIDC_ISSUER_URL` | No | Kanidm per-client OIDC issuer: `https://<kanidm-origin>/oauth2/openid/<client_id>` |
| `OIDC_CLIENT_ID` | No | OAuth2 client ID |
| `OIDC_CLIENT_SECRET` | No | OAuth2 client secret |
| `DEFAULT_MAIL_DOMAIN` | No | Shared email domain, such as `somecompany.com`. Adding or editing a person then only asks for the part before the `@`; a different full address can still be entered |

When OIDC variables are unset, the app runs in **dev mode** with automatic admin login.

## Running Locally

### Prerequisites

- Rust 1.85+
- Node.js 22+
- A running Kanidm instance

### Steps

```bash
# 1. Install frontend dependencies and build
cd frontend
npm install
npm run build
cd ..

# 2. Copy and configure environment
cp .env.example .env
# Edit .env with your Kanidm details

# 3. Build and run the backend
source .env
cargo run
```

The app will be available at `http://localhost:8080`.

### Custom port

The server listens on `0.0.0.0:8080` by default. To run on a different port:

```bash
cargo run -- --port 8081
```

The `--` separator is required — it tells `cargo run` to pass the remaining flags to the
binary. Without it (`cargo run --port 8081`), cargo rejects the flag itself.

Available flags (they override the `LISTEN_ADDR` environment variable):

| Flag | Description |
|---|---|
| `--port <PORT>` | Port to listen on (host kept from `LISTEN_ADDR`, default `0.0.0.0`) |
| `--listen-addr <ADDR>` | Full listen address, e.g. `127.0.0.1:9000` |
| `-h`, `--help` | Print usage |

Alternatively, set `LISTEN_ADDR=0.0.0.0:8081` (in the shell or `.env`).

> **Note:** If OIDC is configured, the callback URL registered in Kanidm contains the port
> (`http://localhost:8080/api/auth/callback`). After changing the port, update the OAuth2
> client's redirect URL in Kanidm and `EXTERNAL_URL` to match.

### Development mode

For frontend development with hot reload:

```bash
# Terminal 1: backend
cargo run

# Terminal 2: frontend dev server (proxies /api to backend)
cd frontend
npm run dev
```

### Look and feel

The UI follows a "registry" style: paper and ink, condensed Oswald headings, ruled lines, and icons that
sit inline with text. Read [docs/STYLE_GUIDE.md](docs/STYLE_GUIDE.md) before adding or changing
UI; it lists the tokens, the signature details and the patterns to avoid.

### Translations

UI text lives in `frontend/src/i18n/`. `en.ts` is the source; each other language is a file with
the same keys, type-checked so a missing or misspelled key fails the build. Placeholders such as
`{name}` must be kept, and keys ending in `_one` / `_other` are singular and plural forms.

To add a language, copy `da.ts` to e.g. `de.ts`, translate the values, and register it in
`LOCALES` and `CATALOGS` in `frontend/src/i18n/index.tsx`.

Messages that come from the backend (validation errors) are shown as the backend sends them, in
English.

## Running with Docker

```bash
# Build the image
docker build -t kanidm-admin-ui .

# Run
docker run -d \
  --name kanidm-admin \
  -p 8080:8080 \
  -e KANIDM_URL=https://kanidm.example.com:8443 \
  -e KANIDM_API_TOKEN=your_token_here \
  -e EXTERNAL_URL=https://admin.example.com \
  -e OIDC_ISSUER_URL=https://kanidm.example.com:8443/oauth2/openid/kanidm_admin_ui \
  -e OIDC_CLIENT_ID=kanidm_admin_ui \
  -e OIDC_CLIENT_SECRET=your_secret_here \
  kanidm-admin-ui
```

Or use a `.env` file:

```bash
docker run -d --name kanidm-admin -p 8080:8080 --env-file .env kanidm-admin-ui
```

## Authentication Flow

1. Browser requests a page → backend checks for session cookie
2. If no session, redirects to Kanidm OIDC login
3. User authenticates with Kanidm → redirected back with auth code
4. Backend exchanges code for tokens → creates encrypted session cookie
5. All subsequent API calls include the session cookie
6. Backend uses its service account API token for Kanidm API calls (server-side only)

## Security Model

- **No credentials in browser**: The Kanidm service account token never leaves the server
- **Session encryption**: Cookie values are encrypted with AES-GCM using `ring`
- **OIDC authentication**: Admins authenticate via Kanidm's OIDC flow
- **Delegated admin**: The backend uses a service account with appropriate Kanidm admin permissions
- **Fail closed**: 401/403 errors from Kanidm are propagated to the client
- **No database**: All data lives in Kanidm; this app is stateless

## API Routes

All routes are prefixed with `/api`:

| Method | Path | Description |
|---|---|---|
| GET | `/api/auth/login` | Initiate OIDC login (or dev login) |
| GET | `/api/auth/callback` | OIDC callback |
| POST | `/api/auth/logout` | Clear session |
| GET | `/api/auth/whoami` | Current user info |
| GET | `/api/users` | List users (optional `?q=search`) |
| POST | `/api/users` | Create user |
| GET | `/api/users/:id` | Get user details |
| PATCH | `/api/users/:id` | Update display name and email |
| DELETE | `/api/users/:id` | Delete user |
| GET | `/api/users/:id/sign-in-status` | Sign-in methods the user has set up |
| POST | `/api/users/:id/disable` | Suspend user (sets `account_expire`) |
| POST | `/api/users/:id/enable` | Restore user (clears `account_expire`) |
| POST | `/api/users/:id/set-password` | Generate a one-time credential reset link |
| GET | `/api/users/:id/groups` | Get user's groups |
| POST | `/api/users/:id/groups/:group` | Add user to group |
| DELETE | `/api/users/:id/groups/:group` | Remove user from group |
| GET | `/api/groups` | List groups |
| POST | `/api/groups` | Create group |
| GET | `/api/groups/:id` | Get group details |
| PATCH | `/api/groups/:id` | Update group description |
| DELETE | `/api/groups/:id` | Delete group |
| GET | `/api/groups/:id/members` | Get group members |
| POST | `/api/groups/:id/members/:member` | Add member to group |
| DELETE | `/api/groups/:id/members/:member` | Remove member from group |
| GET | `/api/oauth2` | List OAuth2 apps |
| POST | `/api/oauth2` | Create OAuth2 app |
| GET | `/api/oauth2/:name` | Get OAuth2 app |
| DELETE | `/api/oauth2/:name` | Delete OAuth2 app |
| POST | `/api/oauth2/:name/access/:group` | Let a group sign in (scopes `openid profile email`) |
| DELETE | `/api/oauth2/:name/access/:group` | Remove a group's access |

## License

MPL-2.0
