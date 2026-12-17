# Investment Club Bot v2

This version restructures the bot and makes `/research` movement-led.

## What changed

- EODHD daily history is the authoritative source for 4W, 13W, 26W and 52W performance.
- Finnhub is used for company profile and analyst data when available.
- `/research` classifies the recent move before generating the report.
- Up to 30 recent articles are collected, deduplicated and AI-ranked for relevance.
- The final report distinguishes confirmed catalysts from plausible explanations.
- Long Discord reports are sent across multiple messages instead of being cut off.
- The code is split into commands, services, configuration and utilities.

## Railway variables

Required:
- `DISCORD_TOKEN`
- `CLIENT_ID`
- `GUILD_ID`
- at least one of `EODHD_API_KEY` or `FINNHUB_API_KEY`

For `/research`:
- `OPENAI_API_KEY`

Optional:
- `OPENAI_MODEL` — defaults to `gpt-4.1-mini`

## Deploy

Replace the contents of the GitHub repository with these files, commit the change and let Railway redeploy. No new npm dependency is required.

## Important limitation

This version makes EODHD the single source of truth inside the bot. It does not yet read performance directly from the Google Sheet because the uploaded project did not contain a Sheets API endpoint or Apps Script web-app URL. That can be added later without changing the command structure.

## Stock Lab phase 1: nominations and Trading 212 read-only checks

The existing `/research` and `/stock` functionality is retained. New commands:
- `/whoami`: privately displays your Discord user ID.
- `/t212test`: KM only; checks orders, dividends, cash transactions, and instrument metadata access. Returns status only, never account data.
- `/nominate ticker exchange [amount]`: AY/JG/KM only; stores one active weekly nomination (UK Monday week), amount defaults to GBP 10. No trade is placed. Exchange/ticker are entered explicitly and not verified against Trading 212 yet. Does not enforce the turn rotation.
- `/pending` and `/nominations`: privately list the latest 15 records (including cancelled records in nominations).
- `/cancelnomination [week]`: KM only; cancels a pending record, retaining its history.

### Set up on Railway
1. Preserve the existing variables. `T212_API_KEY`, `T212_API_SECRET`, and `T212_BASE_URL=https://live.trading212.com/api/v0` must be set on the bot service. Use a read-only key, without trading permissions.
2. Attach a persistent Railway volume to that same service, mounted at `/data`. Railway supplies `RAILWAY_VOLUME_MOUNT_PATH`; do not fake this variable. Keep a single service replica and back up the volume. The register is stored in `stocklab-nominations.json` on the volume, not in the shared Google Sheet yet. Without a volume, nomination commands refuse to save.
3. Extract the upgrade ZIP. Copy the contents (not the enclosing directory) into the existing local repository, overwriting matching files, preserving `.git`. Commit and push to the branch Railway deploys. Check deployment logs. No new npm dependencies.
4. Ask AY and JG to run `/whoami` and send you their numeric IDs privately. Run it yourself. Add `STOCKLAB_MEMBER_AY`, `STOCKLAB_MEMBER_JG`, `STOCKLAB_MEMBER_KM` to Railway, with their respective numeric IDs (unique, no quotes). KM is the admin. JB can view but cannot nominate. Redeploy.
5. Run `/t212test` in Discord as KM. Report only the returned status lines. HTTP 401/403 usually require checking keys, account, permissions or IP restrictions; HTTP 429 indicates a rate limit. Never share keys.
6. Test `/nominate` with a real upcoming selection, or cancel a test nomination using `/cancelnomination` before using the register for actual matching.

This is a staged upgrade: it does not import transactions, run scheduled syncs, submit trades, verify instrument identity, mark nominations as matched, or write to Google Sheets. Existing Apps Script and dashboard are unchanged. The next phase requires mapping API responses to the spreadsheet and validating private matching/approval and deduplication before enabling writes.

Local checks: `npm run check` and `node --test test/club.test.js` (mocked API; no live credentials used).
