// Use images committed to the skill itself, never badges or links to third-party sites.
function skillCover(owner, repo, branch, tree) {
  let best;
  let bestRank = Infinity;
  for (const file of tree) {
    if (file.type !== "blob" || file.mode === "120000" || file.size === 0 || file.size > 5 * 1024 * 1024) continue;
    const path = file.path.toLowerCase();
    if (!/\.(png|jpe?g|webp|avif|gif)$/.test(path)) continue;
    if (/(^|\/)(\.|node_modules\/|vendor\/|tests?\/)/.test(path)) continue;
    if (/(^|[\/_.-])(badges?|icons?|favicon|logos?|avatar|emoji)([\/_.@-]|$)/.test(path)) continue;

    const parts = path.split("/");
    const stem = parts.pop().replace(/\.[^.]+$/, "");
    let rank;
    if (/^((portfolio[-_])?cover|封面)$/.test(stem)) rank = parts.length ? 1 : 0;
    else if (/^(preview|poster|hero|demo|screenshot|预览|海报|截图)([-_ .]|\d|$)/.test(stem)) rank = 2;
    else if (stem === repo.toLowerCase() || stem === parts.at(-1)) rank = 3;
    else if (/(^|\/)(examples?|demos?|screenshots?|previews?)\//.test(path)) rank = 4;
    else rank = 5;
    if (rank < bestRank) {
      best = file;
      bestRank = rank;
      if (rank === 0) break;
    }
  }
  if (!best) return;
  const path = [owner, repo, "refs", "heads", ...branch.split("/"), ...best.path.split("/")];
  return "https://raw.githubusercontent.com/" + path.map(encodeURIComponent).join("/") + "?v=" + best.sha;
}

// Fetch only public metadata. No GitHub credentials are sent from the visitor's browser.
async function loadRepositories(owner, categories) {
  const login = owner.toLowerCase();
  const api = "https://api.github.com";
  const key = "portfolio-repositories-v1:" + login;
  const curated = new Map();
  for (const group of categories) {
    for (const item of group.items) curated.set(item.repo.toLowerCase(), { category: group.id, image: item.image });
  }
  let previous = null;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved?.items) && Date.now() - saved.time < 86400000) previous = saved.items;
  } catch { /* Storage is optional. */ }

  const items = [];
  const seen = new Set([login, login + ".github.io"]);
  const pending = [];
  const request = (path, signal) => fetch(api + path, {
    credentials: "omit", referrerPolicy: "no-referrer", signal
  });
  try {
    const signal = AbortSignal.timeout(6000);
    for (let page = 1; ; page++) {
      const path = `/users/${owner}/repos?type=owner&sort=created&direction=desc&per_page=100&page=${page}`;
      const response = await request(path, signal).catch(() => request(path, signal));
      if (!response.ok) return previous;
      const repos = await response.json();
      if (!Array.isArray(repos)) return previous;
      for (const repo of repos) {
        if (repo.private !== false || repo.visibility !== "public" || repo.fork || repo.disabled ||
            repo.owner?.login?.toLowerCase() !== login) continue;
        const name = repo.name.toLowerCase();
        const topics = repo.topics || [];
        if (seen.has(name) || topics.includes("portfolio-hide")) continue;
        seen.add(name);
        const custom = curated.get(name);
        const summary = repo.description || "";
        let category;
        if (topics.includes("portfolio-project")) category = "projects";
        else if (topics.includes("portfolio-skill")) category = "skills-tools";
        else if (topics.includes("portfolio-article")) category = "articles";
        else if (custom) category = custom.category;
        else if ([name, ...topics, summary].some(value => /\bskills?\b/i.test(value.replaceAll("_", "-")))) {
          category = "skills-tools";
        }
        const item = { repo: repo.name, summary, category: category || "projects" };
        items.push(item);

        // A known skill still needs its tree for the cover. Unknown repos use the same request for both.
        if (category && (category !== "skills-tools" || custom?.image)) continue;
        if (!repo.pushed_at || !repo.default_branch) continue;
        const revision = [repo.id, name, repo.default_branch, repo.pushed_at, category || "auto"].join(":");
        const known = previous?.find(entry => entry.revision === revision);
        if (known) {
          item.category = known.category;
          item.cover = known.cover;
          item.revision = revision;
        } else {
          pending.push({ item, revision, branch: repo.default_branch });
        }
      }
      if (repos.length < 100) break;
    }
  } catch { return previous; }

  // Inspect paths, never the content of a skill. A slow or empty tree must not hide a repository.
  if (pending.length) {
    const signal = AbortSignal.timeout(3500);
    async function inspect() {
      while (pending.length && !signal.aborted) {
        const { item, revision, branch } = pending.shift();
        try {
          const response = await request(`/repos/${owner}/${item.repo}/git/trees/${encodeURIComponent(branch)}?recursive=1`, signal);
          if (response.status === 403 || response.status === 429) { pending.length = 0; return; }
          if (!response.ok) continue;
          const { tree, truncated } = await response.json();
          if (item.category === "skills-tools" || tree.some(file => file.type === "blob" && /(^|\/)skill\.md$/i.test(file.path))) {
            item.category = "skills-tools";
            item.cover = skillCover(owner, item.repo, branch, tree);
          }
          if (!truncated) item.revision = revision;
        } catch { /* Leave this project eligible for a retry on the next visit. */ }
      }
    }
    await Promise.all([inspect(), inspect(), inspect()]);
  }
  try {
    localStorage.setItem(key, JSON.stringify({ time: Date.now(), items }));
  } catch { /* Private browsing or full storage. */ }
  return items;
}
