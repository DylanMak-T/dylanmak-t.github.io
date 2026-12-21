const $ = selector => document.querySelector(selector);
const number = n => String(n).padStart(2, "0");
const invitation = $("#invitation");
const unseal = $("#unseal");
const stack = $(".mini-covers");
const home = $("#home");
const collection = $("#collection");
const gallery = createGallery(openCategory);
const depth = createDepthCarousel($("#deck"));
let language = "zh";
let selected = null;
let returnTo = null;
let syncing = true;

try {
  if (localStorage.getItem("portfolio-language") === "en") language = "en";
} catch { /* Storage is optional for a local copy. */ }

const local = value => typeof value === "string" ? value : value[language] || value.zh || value.en;
const t = (zh, en) => language === "zh" ? zh : en;
const github = "https://github.com/" + profile.github;
const pending = () => t("待更新", "Coming soon");

function renderEnvelope() {
  $(".open-prompt span").textContent = t("点击拆信", "Open letter");
  unseal.ariaLabel = t("点击拆信，进入个人网站", "Open letter to enter the personal website");
}

// Match the last frame of each paper card to its cover on the gallery arc.
function alignCovers() {
  const origin = unseal.getBoundingClientRect();
  const side = parseFloat(getComputedStyle(stack).width);
  if (!side) return;
  Array.from(stack.children).forEach((card, index) => {
    const frame = $("#frames").children[index];
    const rect = frame.getBoundingClientRect();
    const dx = rect.left + rect.width / 2 - (origin.left + origin.width / 2);
    const dy = rect.top + rect.width / 2 - (origin.top + origin.height / 2);
    const tilt = frame.querySelector(".cover").style.transform;
    card.style.setProperty("--destination", `translate(${dx}px, ${dy}px) ${tilt} scale(${rect.width / side})`);
  });
}

async function openLetter() {
  if (invitation.hidden || invitation.inert) return;
  invitation.inert = home.inert = true;
  // Copy the current language and artwork before the gallery applies perspective.
  for (const cover of document.querySelectorAll("#frames .cover")) {
    stack.append(cover.cloneNode(true));
  }
  unseal.classList.add("opening");
  home.classList.add("received");
  home.hidden = false;
  gallery.layout();
  alignCovers();
  window.addEventListener("resize", alignCovers);
  await Promise.allSettled(home.getAnimations().map(animation => animation.finished));
  window.removeEventListener("resize", alignCovers);
  invitation.hidden = true;
  stack.replaceChildren();
  home.inert = false;
  home.classList.remove("received");
  if (!selected) $("#name").focus({ preventScroll: true });
}

unseal.onclick = openLetter;

function addLink(container, label, href) {
  if (!href) return;
  const link = document.createElement("a");
  link.textContent = label;
  link.href = href;
  if (!href.startsWith("mailto:")) {
    link.target = "_blank";
    link.rel = "noopener noreferrer";
  }
  container.append(link);
}

function renderProfile() {
  $("#name").textContent = local(profile.name);
  $("#role").textContent = local(profile.role);
  $("#bio").textContent = local(profile.bio);
  const portrait = $("#portrait");
  portrait.hidden = !profile.portrait;
  if (profile.portrait) {
    portrait.src = profile.portrait;
    portrait.alt = local(profile.name);
  }
  const contacts = $("#contacts");
  contacts.replaceChildren();
  addLink(contacts, "GitHub ↗", github);
  const cv = profile.resume;
  const cvLabel = cv[language] ? t("简历", "Résumé") : t("简历（英文）", "Résumé (中文)");
  addLink(contacts, cvLabel, cv[language] || cv.zh || cv.en);
  if (profile.email) addLink(contacts, t("邮件", "Email"), "mailto:" + profile.email);
  $("#work span").textContent = t("查看项目", "View projects");
  $("#browse span").textContent = t("滑动浏览分类", "Browse categories");
  $("#gallery").ariaLabel = t("作品分类", "Portfolio categories");
}

function renderGallery() {
  const track = $("#frames");
  const template = $("#frame-template").content.firstElementChild;
  const nav = $("#categories");
  nav.ariaLabel = t("选择分类", "Choose category");
  categories.forEach((category, index) => {
    const link = track.children[index] || track.appendChild(template.cloneNode(true));
    const name = local(category.name);
    const count = category.items.length;
    const status = count ? t(count + " 个公开仓库", count + (count === 1 ? " public repository" : " public repositories")) : pending();
    link.dataset.index = index;
    link.href = "#" + category.id;
    const first = count ? local(category.items[0].name) : "";
    link.dataset.open = [name, first, status, t("进入分类", "Explore")].filter(Boolean).join(" · ");
    link.dataset.select = t("移到中间", "Bring into view") + " · " + name;
    const cover = link.querySelector(".cover");
    cover.dataset.category = category.id;
    cover.querySelector(".category-name").textContent = name;
    const preview = cover.querySelector(".preview");
    preview.replaceChildren(...category.items.slice(0, 3).map(item => makeCard(item, category, true)));
    if (!count) preview.append(makeEmpty(category));
    // GitHub can finish loading while the copies are still flying out of the envelope.
    stack.children[index]?.querySelector(".preview").replaceWith(preview.cloneNode(true));
    link.querySelector(".progress").textContent = number(index + 1) + " / " + number(categories.length);
    link.querySelector(".status").textContent = count ? status : "";
    link.querySelector(".view span").textContent = t("进入分类", "Explore");
    const tab = nav.children[index] || nav.appendChild(document.createElement("a"));
    tab.href = "#" + category.id;
    tab.textContent = name;
  });
  gallery.layout();
}

// Capture failures on the original cards and the copies that fly out of the envelope.
document.addEventListener("error", event => {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.dataset.fallback) return;
  image.src = image.dataset.fallback;
  delete image.dataset.fallback;
}, true);

// Keep the category as the only link on the homepage. The full card opens the repository.
function makeCard(item, category, miniature = false) {
  const card = document.createElement(miniature ? "span" : "a");
  card.className = miniature ? "mini-entry" : "entry";
  card.append($("#card-template").content.cloneNode(true));
  card.querySelector(".repo").textContent = item.repo;
  card.querySelector("strong").textContent = local(item.name);
  card.querySelector(".summary").textContent = local(item.summary);
  const image = card.querySelector("img");
  if (item.cover) {
    image.referrerPolicy = "no-referrer";
    image.dataset.fallback = category.cover;
  }
  image.src = item.image || item.cover || category.cover;
  if (miniature) return card;

  card.href = github + "/" + encodeURIComponent(item.repo);
  card.target = "_blank";
  card.rel = "noopener noreferrer";
  card.draggable = false;
  const destination = document.createElement("span");
  destination.className = "destination";
  destination.textContent = t("在 GitHub 查看仓库", "View on GitHub");
  card.append(destination);
  return card;
}

function makeEmpty(category) {
  const card = $("#empty-template").content.firstElementChild.cloneNode(true);
  card.querySelector("use").setAttribute("href", "#empty-" + category.id);
  card.querySelector(".empty-label").textContent = pending();
  return card;
}

function renderCollection(start = 0) {
  $("#back span").textContent = t("返回首页", "Back home");
  for (const tab of $("#categories").children) {
    if (tab.hash === location.hash) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  const deck = $("#deck");
  deck.ariaLabel = local(selected.name);
  $("#previous").ariaLabel = t("上一张", "Previous card");
  $("#next").ariaLabel = t("下一张", "Next card");
  depth.set(selected.items.map(item => makeCard(item, selected)), start);
  if (!selected.items.length) {
    const placeholder = makeEmpty(selected);
    if (syncing) placeholder.querySelector(".empty-label").textContent = t("正在读取 GitHub…", "Loading from GitHub…");
    $("#cards").append(placeholder);
  }
}

async function syncPortfolio() {
  const repos = await loadRepositories(profile.github, categories);
  syncing = false;
  const emptyMessage = $("#cards .empty-label");
  if (emptyMessage) emptyMessage.textContent = pending();
  if (!repos) return;
  const custom = new Map(categories.flatMap(group => group.items.map(item => [item.repo.toLowerCase(), item])));
  const focused = document.activeElement?.closest(".entry");
  const current = focused?.querySelector(".repo").textContent;
  let changed = false;
  for (const group of categories) {
    const items = repos.filter(item => item.category === group.id).map(({ repo, summary, cover }) => {
      const name = repo.replace(/[-_]+/g, " ").trim().replace(/\b[a-z]/g, c => c.toUpperCase());
      const item = custom.get(repo.toLowerCase()) || { repo, name: name || repo, summary };
      return cover && !item.image ? { ...item, cover } : item;
    });
    if (items.length === group.items.length && items.every((item, i) => item === group.items[i])) continue;
    group.items = items;
    changed = true;
    if (selected === group) {
      renderCollection(Math.max(0, items.findIndex(item => item.repo === current)));
      if (focused) ($("#cards .entry:not([inert])") || $("#deck")).focus({ preventScroll: true });
    }
  }
  if (changed) renderGallery();
}

function setTitle() {
  document.title = (selected ? local(selected.name) : t("个人作品集", "Portfolio")) + " — " + local(profile.name);
}

history.scrollRestoration = "manual";
function openCategory(index, trigger) {
  gallery.select(index);
  returnTo = { trigger, top: trigger.getBoundingClientRect().top };
  history.pushState({ fromHome: true }, "", "#" + categories[index].id);
  route();
}

// Switching category inside the collection keeps Back a one-step trip home.
$("#categories").onclick = event => {
  const tab = event.target.closest("a");
  if (!tab || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash === tab.hash) return;
  history.replaceState(history.state, "", tab.hash);
  route();
};
$("#work").onclick = event => {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  openCategory(0, event.currentTarget);
};

function route() {
  selected = categories.find(category => "#" + category.id === location.hash);
  setTitle();
  if (selected) {
    invitation.hidden = true;
    const index = categories.indexOf(selected);
    gallery.select(index);
    home.hidden = true;
    collection.hidden = false;
    renderCollection();
    window.scrollTo(0, 0);
    $("#deck").focus({ preventScroll: true });
    return;
  }
  if (!invitation.hidden) return;
  const wasOpen = !collection.hidden;
  collection.hidden = true;
  home.hidden = false;
  gallery.layout();
  if (!wasOpen) return;
  const current = $("#frames").children[gallery.current()];
  const trigger = returnTo?.trigger === $("#work") ? $("#work") : current;
  if (returnTo && returnTo.trigger === trigger) {
    window.scrollBy(0, trigger.getBoundingClientRect().top - returnTo.top);
  } else {
    trigger.scrollIntoView({ block: "center" });
  }
  trigger.focus({ preventScroll: true });
  returnTo = null;
}

$("#back").onclick = () => {
  if (history.state?.fromHome) history.back();
  else {
    history.replaceState(null, "", location.href.split("#")[0]);
    route();
  }
};
window.addEventListener("popstate", route);
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && selected) $("#back").click();
});

function renderLanguage() {
  document.documentElement.lang = t("zh-CN", "en");
  document.querySelectorAll(".language").forEach(button => {
    button.textContent = t("English", "中文");
    button.lang = t("en", "zh-CN");
  });
  renderEnvelope();
  renderProfile();
  renderGallery();
  if (selected) renderCollection(depth.current());
  setTitle();
}

document.querySelectorAll(".language").forEach(button => {
  button.onclick = () => {
    const y = scrollY;
    language = t("en", "zh");
    try { localStorage.setItem("portfolio-language", language); } catch { /* Storage is optional. */ }
    renderLanguage();
    window.scrollTo(0, y);
  };
});

// A click on the GitHub profile already counts as opening the envelope.
const autoOpen = location.hash === "#open";
if (!location.hash || autoOpen) invitation.hidden = false;
renderLanguage();
route();
syncPortfolio();
if (autoOpen) {
  history.replaceState(null, "", location.href.split("#")[0]);
  window.addEventListener("load", openLetter, { once: true });
}
