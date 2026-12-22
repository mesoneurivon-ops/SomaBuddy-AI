# SomaBuddy

The official website for SomaBuddy, an intelligent multilingual learning companion by Neurivon. The application uses Next.js App Router, TypeScript, and a server-side streaming proxy to Dify.

## Requirements

- Node.js 20.9 or later
- npm
- A Dify application API key and a reachable Dify API

## Local development

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/mesoneurivon-ops/SomaBuddy-AI.git
   cd SomaBuddy-AI
   npm install
   ```

2. Create a local environment file:

   ```bash
   cp .env.example .env.local
   ```

3. Configure `DIFY_BASE_URL` and `DIFY_APP_API_KEY` in `.env.local`. The base URL includes the Dify API version path, normally `https://api.dify.ai/v1`. Keep all API keys private; never add `.env.local` to Git. Configure the separate Knowledge variables only if enabling administrator imports.

4. Start the development server:

   ```bash
   npm run dev
   ```

   Visit [http://localhost:3000](http://localhost:3000). Without Dify credentials, the website remains usable and the assistant explains how to configure the connection when a message is sent.

## Environment variables

| Variable | Required | Description |
| --- | --- | --- |
| `DIFY_BASE_URL` | For chat | Dify API base URL, including `/v1` (for example `https://api.dify.ai/v1`). |
| `DIFY_APP_API_KEY` | For chat | Secret API key for the SomaBuddy Dify application. Used only by the server. |
| `DIFY_KNOWLEDGE_API_KEY` | For Knowledge imports | Dify Knowledge service API key, scoped to the intended Knowledge base when possible. Server-only. |
| `DIFY_KNOWLEDGE_BASE_ID` | For Knowledge imports | UUID of the Dify Knowledge base that receives administrator uploads. |
| `KNOWLEDGE_ADMIN_TOKEN` | For Knowledge imports | Strong random server-only token of at least 32 characters. Entered by an administrator only on `/admin/knowledge`. |
| `APP_ORIGIN` | In production | Exact public origin, such as `https://somabuddy.com`; required for production chat requests. |
| `UPSTASH_REDIS_REST_URL` | In production | HTTPS REST URL for a shared Upstash Redis database used by request quotas. |
| `UPSTASH_REDIS_REST_TOKEN` | In production | Server-only token for the Upstash Redis database. |
| `RATE_LIMIT_HASH_SECRET` | In production | High-entropy server-only secret used to hash IP addresses and browser IDs for quota keys. |
| `CHAT_GLOBAL_DAILY_LIMIT` | Optional | Maximum valid chat requests per day across all users; defaults to `10000`. This is a request-count cap, not a monetary Dify spend limit. |

The browser sends messages to the same-origin `/api/chat` endpoint. The server validates input and proxies Dify's streaming chat-messages API. Subject selection is passed as contextual text in the supported `query` field, so it does not depend on custom Dify app inputs. Supported image, document, and audio chat attachments (up to 10 MB each) are uploaded server-side to Dify and attached to the streaming chat request. Enable file uploads and the needed file types in the Dify app.

The chat's **Tools & capabilities** panel lists the configured Dify tools: Speech to Text, Google Search, Google Image Search, Text to Speech, Current Time, Local Time to Timestamp, Timestamp to Local Time, Convert Time to Equivalent Time Zone, and Weekday Calculator. Dify decides which tools to invoke during a response. Audio transcription and spoken replies use `/api/audio`; enable them in the published Dify app's **Features → Audio** settings, select a voice for Text to Speech, and publish the app.

For administrator-only Knowledge imports, configure all three Knowledge variables. Create a Dify Knowledge service API key and a Knowledge base UUID, and set a random `KNOWLEDGE_ADMIN_TOKEN` with at least 32 characters. Connect that same Knowledge base to the Dify app's retrieval settings so chat can use imported content. The administrator opens `/admin/knowledge` from Chat Settings and supplies the token and a supported file (up to 10 MB). The upload is stored and indexed in the shared Dify Knowledge base; it is not part of local conversation storage. Never expose the token or Dify API keys in client-side environment variables.

The API applies per-IP limits of 60 requests per minute and 1,000 per day, supplemental per-browser-ID limits of 12 per minute and 150 per day, a default global cap of 10,000 valid chat requests per day, and image quotas of 20 per browser ID and 200 per IP per day. These limits are operational defaults and should be tuned for real deployment traffic. The global request cap does not enforce a monetary Dify spend limit. The browser ID is not authentication and can be changed by a user. Production uses Upstash Redis so limits are shared across server instances; local development uses in-memory limits only. The reverse proxy must overwrite `X-Forwarded-For` with a trusted client address. Redis keys contain keyed hashes rather than raw IP addresses or browser IDs and expire within 24 hours.

Conversation titles, subjects, message display, attachment filenames, Dify conversation IDs, and a browser-scoped identifier are stored in that browser's local storage. Attachment bytes and audio recordings are not stored in local conversation history. The website does not provide accounts, cross-device synchronization, server-side chat history, or remote Dify deletion. Clearing browser storage removes this local copy; it does not control retention by Dify or its configured model providers. Images are sent to Dify without metadata stripping. Audio recordings are sent to Dify for transcription; text-to-speech sends the selected assistant reply text to Dify.

SomaBuddy is intended for learners aged 8 and older, including children under 13. The current website has no age-verification or parental-consent flow. Neurivon has not yet verified the Dify retention/deletion settings, the full list of AI providers and hosting regions, or the applicable child-consent requirements for each launch country. Those are release blockers; the privacy page does not claim legal compliance or a certification.

## Checks and production build

```bash
npm run lint
npm run typecheck
npm run build
npm run start
```

## GitHub and Vercel deployment

1. Push the repository to GitHub. Do not commit `.env.local`, API keys, or other credentials.
2. In Vercel, import the GitHub repository and use the detected Next.js framework defaults.
3. Add all required production variables from `.env.example` in the Vercel project settings. Keep secrets server-side; do not prefix them with `NEXT_PUBLIC_`. Configure an Upstash Redis REST database for shared quotas and a strong random `RATE_LIMIT_HASH_SECRET`.
4. Configure the variables for the Production environment (and Preview if Dify should be available on preview deployments), then redeploy.
5. Verify the homepage and informational routes, then send a message on `/chat` to check the Dify application and its streaming response.

## Before launch

- Verify the Dify application is configured for chat-messages API access and that its key is for the intended application.
- Enable and test Dify file uploads, Speech to Text, Text to Speech, and each required built-in tool. Configure and test a separate Knowledge service API key, dataset UUID, and strong administrator token before exposing imports.
- Test starting a conversation, switching subjects, local history, rename/delete, and continuation with the production Dify app.
- Verify Dify's data handling, retention, deletion controls, model providers, subprocessors, and hosting regions.
- Confirm child-safety, age-appropriate design, parental notice/consent, and privacy requirements for Kenya and every other launch country with qualified reviewers; implement required safeguards before serving children.
- Verify how privacy requests are handled and which data can actually be deleted at Dify and provider level.
- Confirm production environment variables and deployment logs do not expose credentials or private message contents.
- Test the chat and responsive layouts on the target production domain and supported mobile browsers.
