# Video generation providers

Rendering runs on the server. The customer's provider key is held in the
encrypted connection vault (`platform_connections`), the server polls the
render, and the finished file is copied into our own media store before the
job is marked complete.

That last step is not optional. Both providers return a presigned URL that
expires. A media asset left pointing at one publishes correctly today and
404s later, so a render is only "done" once the bytes are ours.

## What is supported

| Provider | What it makes | Credential | Billing |
|---|---|---|---|
| **Seedance** | A scene from a text prompt, with audio | a **fal** key (`id:secret`) | per second, see below |
| **HeyGen** | A presenter-led avatar video with a spoken script | HeyGen API key | plan credits |

These are not interchangeable. Seedance produces footage; HeyGen produces a
person talking. Picking blind gets you a talking head when you wanted b-roll,
which is why each provider's `description` says so in the picker.

### Seedance

ByteDance does not sell Seedance directly to third parties. fal hosts it, so
that is the route, and the key a customer pastes is a **fal** key, not a
"Seedance" key.

- Submit: `POST https://queue.fal.run/bytedance/seedance-2.5/us/text-to-video`
- Auth: `Authorization: Key <id:secret>`
- The submit response carries `status_url` and `response_url`; we poll those
  rather than rebuilding the paths, so a route reorganisation at fal does not
  break us.
- Status moves `IN_QUEUE` → `IN_PROGRESS` → `COMPLETED`. Anything else is
  treated as a failure — an unrecognised phase must not read as success.
- Result: `{ video: { url } }`.

Cost is estimated from fal's published per-second list price and recorded as a
spend event, so generation lands on the same ledger and under the same caps as
ad spend. It is a list price, not a quote: a rate change at fal shows up on
their invoice before it shows up here.

| Resolution | USD/second |
|---|---|
| 480p | 0.2205 |
| 720p | 0.4730 |
| 1080p | 1.164 |
| 4k | 1.840 |

### HeyGen

- Verify: `GET /v2/user/remaining_quota`
- Submit: `POST /v3/video-agents` with `{ prompt, orientation }`
- Auth: `x-api-key: <key>`
- Two stages. The agent writes and storyboards first, and `video_id` is null
  until that finishes; only then is `GET /v3/videos/{id}` meaningful. Treating
  the missing id as a failure would break every render.
- A session can report `waiting_for_input`. Nothing server-side can answer it,
  so the job fails with that reason rather than polling forever.

HeyGen bills in plan credits, not per second, so `estimateCost` returns null.
Reporting a made-up figure would be worse than none, because it would land on
the brand's budget.

## What is not supported, and why

**OpenArt** has no public generation API. It offers a web app, an OAuth MCP
server (`mcp.openart.ai`) and a CLI — none of which takes an API key a server
can use on a customer's behalf. `api.openart.ai` has no DNS record.

**Google Veo / Flow.** Flow has no public API at all. The Veo 3.1 preview
models that this codebase used to call (`veo-3.1-generate-preview`,
`veo-3.1-fast-generate-preview`, `veo-3.1-lite-generate-preview`) were shut
down on 22 October 2026; Google's deprecations page names
`gemini-omni-1.2-flash` as the replacement, on a different endpoint shape
(`POST /v1beta/interactions`). Google video generation was dropped here at the
customer's direction rather than migrated.

## History

The previous implementation called `api.seedance.ai` and `api.openart.ai` from
the **browser**, with the key in `localStorage`. Neither host has a DNS record,
so no render ever ran. The Video Studio's "Google Veo 3.1" option did not call
Veo either — it fell through to the Seedance path.

## Configuration

Base URLs are overridable so the tests can point at a stand-in:

```
FAL_BASE_URL=https://queue.fal.run
HEYGEN_BASE_URL=https://api.heygen.com
SEEDANCE_MODEL=bytedance/seedance-2.5/us/text-to-video
VIDEO_JOB_TIMEOUT_MS=1800000
MAX_VIDEO_BYTES=268435456
```

Keys are per brand and set in the AI Video Studio, not through the environment.

## Jobs

A render outlives the tab that started it. `GET /api/video-gen/jobs/:id`
advances one job on demand, and the cron calls `advanceVideoJobs()` so a render
still completes and lands in the media library when nobody is watching.
Terminal jobs are never re-processed, so neither path can re-download or
re-bill a finished render.
