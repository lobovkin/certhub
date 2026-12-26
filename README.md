# CertHub

The source and the data of [certhub.io](https://certhub.io/), a catalogue of ACME clients that somebody still works on.

The data is in `data/`:

| File | What it holds | Who changes it |
|---|---|---|
| `clients/<slug>.json` | facts about one project, with sources | people |
| `authorities.json`, `topics.json` | certificate authorities, topic pages | people |
| `candidates.json` | every project we looked at, and why it is in or out | people |
| `listed-inactive.json` | small projects without updates, one line each | people |
| `bots.json` | accounts whose commits do not count | people |
| `activity.json`, `events.json`, `lastmod.json` | dates of commits and releases, the feed, page dates | the daily job only |

## Commands

You need Node.js 24 and Corepack.

```bash
corepack pnpm install
corepack pnpm check        # lint, types, tests, build, links
corepack pnpm test:e2e     # browser tests
corepack pnpm test:content # rules for texts and facts
node scripts/serve.ts      # shows dist/ on http://localhost:8080
GITHUB_TOKEN=… corepack pnpm run update  # collects commits and releases
```

The build reads `SITE_URL`, `INDEXABLE`, `REPO_URL` and `BUILD_DATE`. Without `INDEXABLE=true` every page asks search engines to stay away.

## Jobs

- `daily.yml` collects activity, saves the data and deploys. If more than 10% of the projects change status at once, it stops and opens an issue. Run it by hand with `confirm` when the change is real.
- `monthly.yml` opens an issue with facts to check again and new repositories to look at.
- `check.yml` tests every pull request and deploys `main`.
- `deploy.yml` builds and publishes the site; the daily job and `check.yml` call it.

They need the secrets `CLOUDFLARE_API_TOKEN` (permission: Cloudflare Pages, edit) and `CLOUDFLARE_ACCOUNT_ID`, and the variable `REPO_URL`.

## Licence

Code: MIT. Data in `data/`: CC BY 4.0. See `LICENSE`.
