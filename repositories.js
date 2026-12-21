// Fetch only public metadata. No GitHub credentials are sent from the visitor's browser.
async function loadRepositories(owner, categories) {
  const login = owner.toLowerCase();
  const api = "https://api.github.com";
  const key = "portfolio-repositories-v1:" + login;
  const curated = new Map();
  for (const group of categories) {
    for (const item of group.items) curated.set(item.repo.toLowerCase(), group.id);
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
        const item = { repo: repo.name, summary: repo.description || "", category: "projects" };
        items.push(item);

        if (topics.includes("portfolio-project")) continue;
        if (topics.includes("portfolio-skill")) item.category = "skills-tools";
        else if (topics.includes("portfolio-article")) item.category = "articles";
        else if (curated.has(name)) item.category = curated.get(name);
        else if ([name, ...topics, item.summary].some(value => /\bskills?\b/i.test(value.replaceAll("_", "-")))) {
          item.category = "skills-tools";
        } else if (repo.pushed_at && repo.default_branch) {
          const revision = [repo.id, repo.default_branch, repo.pushed_at].join(":");
          const known = previous?.find(entry => entry.revision === revision);
          if (known) {
            item.category = known.category;
            item.revision = revision;
          } else {
            pending.push({ item, revision, branch: repo.default_branch });
          }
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
          if (tree.some(file => file.type === "blob" && /(^|\/)skill\.md$/i.test(file.path))) {
            item.category = "skills-tools";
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
