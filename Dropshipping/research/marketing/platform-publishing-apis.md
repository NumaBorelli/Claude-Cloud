# Can publishing be automated? Official APIs, reality check

Written 2026-12-08; sources accessed 2026-12-08. Official API only (no browser bots, no unofficial endpoints, which risk account bans and ToS breach).

## Bottom line

| Platform | Fully automated public posting, free, for us? | Realistic mode | One-time human steps |
|---|---|---|---|
| TikTok | No, not until the API client passes an audit. Unaudited = private posts only. | Human posts from app; or API upload-to-inbox (draft) if an app is registered. Direct Post as private test only. | Developer account/app registration; audit; or just skip the API. |
| Instagram | Possible in principle (professional account + Facebook Page + Meta app), but app review is needed for non-test users; for our own account it may work in development mode. | Auto-publish own account via Graph API, or human posts. | Create business account, Page, Meta developer app, tokens. |
| YouTube Shorts | Yes, plausibly: videos.insert is free (quota 100 uploads/day). Docs conflict on whether unverified projects are forced private. | Auto-upload; verify visibility after the first test. | Google Cloud project, OAuth consent, one-time interactive authorisation. |
| Pinterest | Not on Trial access (pins are sandbox-only, visible to creator). Standard access needs approval with demo video. | Human posts, or apply for Standard. | Business account, developer app, approval (weeks). |

Recommendation: design the pipeline so the output is a ready-to-post package (MP4, thumbnail, caption, hashtags, link) and a notification to a human with a posting checklist. Treat automated publishing as an optional later upgrade, tested YouTube first, Instagram second. Do not spend effort on TikTok audit for a one-store start.

## TikTok Content Posting API

Facts (official: https://developers.tiktok.com/doc/content-sharing-guidelines ):
- Unaudited clients: "all content uploaded via this endpoint will be restricted to private viewing mode" (SELF_ONLY); up to 5 users may post in a 24 h window; the posting account must be private at the time. To make a post public the owner must set the account public and change each post to "Everyone" in-app.
- Lifting this requires an audit confirming ToS compliance. A third-party guide says passing app review is not the same as passing the posting audit (https://www.socialync.io/blog/tiktok-content-posting-api-guide-2026). Approval time and criteria are not published; treat as uncertain (null).
- Audited clients: each creator account has a 24 h posting cap, "typically around 15" per day, shared across all Direct Post clients; you must stop and ask the user to retry later when creator_info says the creator cannot post.
- Two modes: Direct Post (needs `video.publish`; the app must show the creator's privacy options, comment/duet/stitch settings, and commercial disclosure toggles in its UI) and Upload (content goes to the creator's inbox as a draft; the creator finishes and publishes in the app). Scope names per a July 2026 third-party guide (https://vorplabs.com/agent-tools/tiktok-content-posting-api); verify in the official docs at registration time. Upload-to-inbox is the closest legitimate "semi-automation".
- Direct Post apps are expected to implement user-facing consent UI, so a headless GitHub Action posting to a public feed is unlikely to pass an audit.

Honest conclusion: free but only private/draft. Public automated TikTok posting for a hobby store is not realistically achievable at CHF 0 and low effort. Fallback: pipeline outputs files; the human uploads in the TikTok app (about 2 minutes per video), selecting commercial-content disclosure "Your brand". Optional: register an app and use Upload-to-inbox so the draft appears on the phone (task for adult, expected value low).

One-time human steps if attempted: create the developer account (accepts ToS, adult), register app with a website URL and privacy policy URL (we have GitHub Pages), request Content Posting API product, submit the audit form. Do not do this until we have posted manually for several weeks.

## Instagram Graph API content publishing

Facts (official: https://developers.facebook.com/docs/instagram-platform/content-publishing ):
- Requires an Instagram professional (Business or Creator) account. If the linked Facebook Page requires Page Publishing Authorization (PPA), publishing is blocked until PPA is complete.
- Permissions (depending on login type): `instagram_basic`, `instagram_content_publish`, `pages_read_engagement` (Facebook Login for Business) or `instagram_business_basic`, `instagram_business_content_publish` (Instagram Login). Advanced/Standard Access levels apply; the page does not describe the review process. General Meta practice: an app in development mode can act on accounts of people with a role on the app without review; going live for other users needs App Review and business verification. (From general knowledge, not in the fetched page; verify.)
- Limit: 100 API-published posts per 24 h moving window (the doc's carousel section says 50; the page contradicts itself). Reels are supported (`REELS`); videos must be hosted on a public URL at publish time (we could use GitHub release assets/Pages? Pages deploy is a public site; large video files should not be committed; use a short-lived public URL). Resumable upload only with Facebook Login for Business.
- No shopping tags or filters.

Realistic: for our own single account, development-mode app + long-lived token stored as a GitHub secret can publish Reels automatically. Needs a Facebook Page, Instagram business account, a Meta developer account (adult), possibly PPA. Risk: token expiry (long-lived tokens last about 60 days and need refresh); account flags if behaviour looks automated; Meta may require business verification. Fallback: human uploads in app.

## YouTube Data API uploads

- Cost: `videos.insert` uses a dedicated quota bucket, 1 unit per call, default 100 uploads/day and 100/minute per project (https://developers.google.com/youtube/v3/docs/videos/insert , https://developers.google.com/youtube/v3/determine_quota_cost). Plenty for us.
- Private-lock question: older docs said videos uploaded from unverified API projects created after 2020-07-28 are locked private until an API compliance audit (still visible in localized docs and a 2021 forum report). The current English upload guide says "Videos uploaded from unverified API projects aren't restricted to private viewing mode" and that an audit is not needed for public/unlisted uploads (https://developers.google.com/youtube/v3/guides/uploading_a_video). The English videos.insert page we fetched has no such note. Conclusion: probably no longer applies, but unconfirmed; test with one unlisted upload first, and if locked private apply for the audit.
- Human steps: Google Cloud project, enable YouTube Data API, OAuth consent screen (External, testing mode allows refresh tokens that expire after 7 days, which breaks unattended automation; set to production "unverified" for personal use, with a warning screen; general knowledge, verify), one interactive login by the channel owner, store the refresh token as a GitHub secret. Shorts are normal uploads: vertical, <=3 min, include "#Shorts" in title or description is optional.
- Fallback: human uploads in YouTube Studio.

## Pinterest API

- Two tiers: Trial and Standard. Trial pins and boards are sandbox items visible only to their creator, and Trial apps reportedly cannot create pins in production; public pins need Standard (community and search-result summaries of https://developers.pinterest.com/docs/key-concepts/access-tiers/ ; the official page returned 404 on the path we tried, so details come from secondary sources). Standard upgrade requires a demo video of a real workflow including pin creation; reported wait of weeks, with reports of rejections. Approvals not guaranteed.
- Realistic: skip API at the start. A human uploads video pins in the Pinterest app or the web scheduler (Pinterest has a native free scheduler, verify) with destination URL. Revisit once there are 20+ proven videos.

## Notification and handoff design (works on GitHub Actions)

1. Workflow renders package; uploads as a GitHub Actions artifact or release asset (the repo is public, so only publish assets that are meant to be public; unreleased product videos are not secret, but watch bandwidth).
2. Notify the human: GitHub issue assigned to the operator (email notification built in, free) with the caption, hashtags, link and a download link. Alternatives: ntfy.sh topic push (free, no account; topic name must be unguessable and not stored in repo, store as secret; infra agent decides).
3. Human posts, then records post URL/date in the content JSON (`posted`) and later metrics (see framework).

## Not verified
TikTok audit timeline and acceptance criteria; Meta app-review requirements for development mode; YouTube OAuth token expiry behaviour; exact Pinterest Standard criteria.
