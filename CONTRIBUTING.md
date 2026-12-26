# Contributing

Corrections and missing projects are welcome, also from the authors of a project.

- To add a project, create `data/clients/<slug>.json`. Copy an existing file and change it. `src/shared/types.ts` explains the fields.
- Every fact needs a page that confirms it in `sources`, with the day you read it. If you cannot confirm a fact, write `null`: the page then says "unknown".
- Write the summary in your own words, 80 to 300 characters. Say what the project does and what sets it apart. No praise.
- Add the project to `data/candidates.json` with the decision and the reason.
- Do not edit `activity.json`, `events.json` or `lastmod.json`. The daily job writes them. A new project appears on the site after the next daily run; until then the build leaves it out and says so.
- Run `corepack pnpm check` and `corepack pnpm test:content` before you open a pull request.

What belongs in the catalogue is described on <https://certhub.io/methodology/>.
