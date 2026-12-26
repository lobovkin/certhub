import { html } from '../html.ts'
import { SITE_NAME, type Page, type SiteConfig } from '../layout.ts'

export function methodologyPage(c: SiteConfig): Page {
  return {
    path: '/methodology/',
    title: `How we choose and check ACME clients | ${SITE_NAME}`,
    description: 'Which projects belong in the catalogue, how we decide that a project is maintained, how often we check it, and where the facts on each page come from.',
    index: true,
    body: html`<div class="intro">
<h1>How we check</h1>
<p>A project is listed because it speaks ACME and somebody still works on it. We do not give scores.</p>
</div>
<section>
<h2>What belongs here</h2>
<p>Software that obtains certificates over ACME version 2 (RFC 8555), or a library for doing so: separate clients, servers and panels with ACME built in, plugins for other systems, and managed services. A wrapper around another client is listed when issuing and renewing certificates is its stated purpose; its page then names the client inside.</p>
<p>ACME servers, DNS helpers and test tools are left out. So are container images and packages of a project that already has a page.</p>
</section>
<section>
<h2>Active, quiet, no longer maintained</h2>
<dl class="facts">
<div><dt>Active</dt><dd>a commit or a release in the last 12 months</dd></div>
<div><dt>Quiet</dt><dd>the last one was 12 to 24 months ago; the list says “no updates since” and the date</dd></div>
<div><dt>No longer maintained</dt><dd>nothing for more than 24 months, or the repository is archived; the project moves to <a href="/inactive/">a separate list</a></dd></div>
</dl>
<p>If the authors themselves say that they have stopped, we believe them, even when a small commit appears later. The project page then gives the reason.</p>
<p>Small finished tools may need few changes, so a quiet project is not a broken one. The date tells you when somebody last touched it, not how good it is.</p>
</section>
<section>
<h2>How the dates are collected</h2>
<p>A program asks GitHub, GitLab and Gitea-based forges for the latest commit on the main branch and the latest release. Commits made by bots do not count, because automatic dependency updates continue long after people have left. Releases always count, unless a project publishes them automatically.</p>
<p>For a large product we look only at commits to its ACME code where that code has its own directory. A release of the product still counts, because it ships that code. The project page says which date covers what.</p>
<p>Lists start with the projects that have the most stars. Stars show how well known a project is, not how good it is. They come from the project’s repository. A dash in the list means that we have no count, or that the stars belong to a larger product and not to its ACME part; these projects come last, by name.</p>
<p>Projects without such a repository, for example commercial ones, are checked by a person. After six months without a new check their page shows “needs recheck”. If a source does not answer, the page keeps the old date and says when it was checked.</p>
</section>
<section>
<h2>Where the facts come from</h2>
<p>We found projects through the <a href="https://letsencrypt.org/docs/client-options/">Let’s Encrypt list of clients</a>, <a href="https://acmeclients.com/">acmeclients.com</a>, GitHub topics and our own search. The descriptions are ours. Features come from each project’s documentation or code, and every page lists the sources and the day we read them.</p>
<p>“Unknown” means that we found no confirmation. It does not mean that the feature is missing.</p>
<p>The catalogue is not complete, and it cannot be: new clients appear all the time.</p>
</section>
${c.repoUrl ? html`<section>
<h2>Corrections and new projects</h2>
<p>Something wrong or missing? <a href="${c.repoUrl}/issues/new/choose">Open an issue</a> or send a change to <a href="${c.repoUrl}">the data files</a>. Please add a link that confirms the fact.</p>
</section>` : null}`,
  }
}
