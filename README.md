# PhD Scholar Workshop & Conference Guide

**Discover. Learn. Research. Connect.**

An automated, All-India academic workshop, conference, FDP, STTP, seminar, and research event discovery platform covering all **28 States and 8 Union Territories of India**. Powered by Python, GitHub Actions, GitHub JSON storage, React + TypeScript + Vite, Tailwind CSS, Leaflet, Recharts, and GitHub Pages.

---

## Architecture Overview

1. **Automated Python Collection Engine (`collector/`)**:
   - Scans 44+ registered credible Indian sources (AICTE, UGC, DST, ANRF/SERB, CSIR, DBT, ICMR, INFLIBNET, NPTEL, IISc, IITs, NITs, IIITs, IISERs, central/state/private universities, IEEE, ACM, ISTE, IETE, CSI, IEI, EasyChair, WikiCFP, Conference Alerts, All Conference Alert).
   - Supports pluggable Search API adapters (Google Programmable Search, SerpAPI, Brave Search, Bing Search), RSS/Atom feeds, XML sitemaps, structured JSON-LD (`schema.org/Event`), and HTML page parsing.
   - Enforces `robots.txt` compliance, polite per-host throttling, ETag/Last-Modified caching, exponential backoff retries, strict timeouts, HTML/XSS sanitization, and safe URL validation.
   - Deduplicates multi-source listings using title similarity, organizer, dates, city, and URLs—preferring the official organizer source and preserving `additional_sources`.
   - Evaluates all dates in **`Asia/Kolkata` (IST)**: removes expired events only after the event end date passes (never because registration or paper submission closed), infers 1-day end dates, preserves uncertain dates safely, and archives expired events separately in `data/archived_events.json`.
   - Detects **NEW** discoveries and meaningful **UPDATED** changes (revised dates, extended deadlines, fees, brochures, venues, speakers) without repeating unchanged events.
   - Preserves previously verified events when a source is temporarily unavailable.

2. **GitHub JSON Storage (`data/` & `config/`)**:
   - `data/events.json`: Active verified events only (starts empty—zero fabricated or sample listings).
   - `data/announcements.json`: Latest Discoveries & Announcements (`NEW` / `UPDATED`).
   - `data/sources.json`: Easily extensible source registry.
   - `data/source_status.json`: Per-source availability, success rate, and error logs.
   - `data/metadata.json`: IST freshness timestamp, websites checked, new/updated/expired counts, and coverage transparency notice.
   - `data/archived_events.json`: Non-public archival dataset of expired events.

3. **Static React + TypeScript Portal (`frontend/`)**:
   - Responsive across desktop, laptop, tablet, Android, and iPhone.
   - 9 dynamic homepage statistics cards, full-text search, multi-facet filters (Event Type, Institution Type, Mode, Price, Status, Research Domain, State/UT, Sorting, and **Research Scholar Opportunities** filters).
   - Interactive All-India Leaflet map (with separate Online Events toggle).
   - Monthly, Weekly, and Timeline Academic Calendar with CSV & RFC 5545 `.ics` export.
   - System Health & Source Monitoring Dashboard and GitHub Issues verification-queue Event Submission modal.

---

## Quick Start (Local Development)

### 1. Python Collector & Tests

```bash
python3 -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r requirements.txt

# Run the complete unit & integration test suite
pytest -v
# Or using standard library unittest:
python3 -m unittest discover -s tests -v

# Dry-run the collector (no JSON files modified)
python3 -m collector.main --dry-run

# Run a real collection cycle locally
python3 -m collector.main
```

### 2. Frontend Development Server

```bash
cd frontend
npm install
npm run dev
```

Build for production:

```bash
cd frontend
npm run build
```

---

## GitHub Repository & Automation Setup

### 1. Push to GitHub

```bash
git init
git add .
git commit -m "feat: initial PhD Scholar Workshop & Conference Guide platform"
git branch -M main
git remote add origin https://github.com/<YOUR_USERNAME>/phd-scholar-workshop-guide.git
git push -u origin main
```

Update `"repository"` in `config/settings.json` to `<YOUR_USERNAME>/phd-scholar-workshop-guide` so the **Suggest Event** modal links directly to your repository's verification queue.

### 2. Configure GitHub Secrets (Optional Search APIs & Notifications)

The platform works out of the box with the 44 registered sources. To enable automated web-wide search discovery and failure alerts, add any of the following under **GitHub Repository → Settings → Secrets and variables → Actions → New repository secret**:

| Secret Name | Purpose |
|---|---|
| `GOOGLE_CSE_API_KEY` | Google Programmable Search JSON API key |
| `GOOGLE_CSE_CX` | Google Programmable Search Engine ID (`cx`) |
| `SERPAPI_API_KEY` | SerpAPI key for Indian academic event search |
| `BRAVE_SEARCH_API_KEY` | Brave Web Search API subscription token |
| `BING_SEARCH_API_KEY` | Bing Web Search API key |
| `NOTIFICATION_WEBHOOK_URL` | Optional Slack/Discord/Teams webhook for failure alerts |

> **Security:** Never hardcode API keys in code or commit `.env` files. Secrets are injected only inside the GitHub Actions collector job and are never exposed to the frontend.

### 3. Enable GitHub Pages Deployment

1. Open your GitHub repository → **Settings → Pages**.
2. Under **Build and deployment → Source**, select **GitHub Actions**.
3. Go to **Actions → Build and Deploy to GitHub Pages → Run workflow** (or push to `main`).
4. Your live portal will publish at `https://<YOUR_USERNAME>.github.io/phd-scholar-workshop-guide/`.

### 4. Daily Schedule & Manual Collector Execution

- **Automatic daily run:** Configured in `.github/workflows/daily-event-collection.yml` with `cron: '47 0 * * *'` (**06:17 AM IST**, non-peak minute).
- **Manual trigger:** Go to **Actions → Daily All-India Event Collection → Run workflow**. You can optionally pass `skip_search`, a single `source_id`, or `dry_run`.
- Commits occur **only when JSON datasets actually change**, and automatically trigger the GitHub Pages deployment workflow.

---

## Adding New Website Sources

Open `data/sources.json` and append an entry to the `"sources"` array:

```json
{
  "id": "iit-bhubaneswar-events",
  "name": "IIT Bhubaneswar Events",
  "url": "https://www.iitbbs.ac.in/index.php/home/events/",
  "category": "Technical Institution",
  "institution_type": "IIT",
  "discovery_method": "html",
  "state": "Odisha",
  "enabled": true,
  "official_priority": 10
}
```

Supported `discovery_method` values: `"html"`, `"rss"`, `"sitemap"`, `"jsonld"`. Commit the change and the next daily (or manual) run will automatically monitor it.
