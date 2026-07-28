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
