// Publishing: one commit with all changed data files, through the GitHub API.
// The token is sent to api.github.com and nowhere else, and is never part of the data or of a download.
import { headerOf, readYaml, toYaml, hasInnerComments } from "./files.js";
import { finished, same } from "./store.js";

const API = "https://api.github.com";

export function settings(site) {
  const name = `cv-editor/${site.repository}/github`, tokenName = `cv-editor/${site.repository}/token`;
  const read = (box, key) => { try { return box.getItem(key); } catch { return null; } };
  const kept = JSON.parse(read(localStorage, name) || "{}");
  return {
    repository: kept.repository || site.repository || "", branch: kept.branch || site.branch || "main",
    get token() { return read(sessionStorage, tokenName) || read(localStorage, tokenName) || ""; },
    get remembered() { return !!read(localStorage, tokenName); },
    save({ repository, branch, token, remember }) {
      Object.assign(this, { repository, branch });
      localStorage.setItem(name, JSON.stringify({ repository, branch }));
      this.forget();
      if (token) (remember ? localStorage : sessionStorage).setItem(tokenName, token);
    },
    forget() { localStorage.removeItem(tokenName); sessionStorage.removeItem(tokenName); },
  };
}

// The page where GitHub makes a token, with everything filled in except the repository, which GitHub asks for.
export const tokenPage = (repository) => `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({ name: "CV editor", description: `Lets the CV editor publish to ${repository}. Under “Repository access”, choose only this repository.`, target_name: repository.split("/")[0] || "", expires_in: "90", contents: "write" })}`;

const PROBLEMS = {
  401: () => "GitHub does not accept this token. It may have expired or been revoked. Make a new one in the GitHub settings.",
  403: (r) => `This token may not write to ${r.repository}. It needs “Contents: Read and write” for that repository.`,
  404: (r) => `GitHub finds no ${r.repository} for this token. Check the name, and that the token covers this repository.`,
};

function client({ repository, token }) {
  return async (method, path, body) => {
    let answer;
    try {
      answer = await fetch(`${API}/repos/${repository}${path}`, { method, cache: "no-store", headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${token}`, "X-GitHub-Api-Version": "2022-11-28", ...(body && { "Content-Type": "application/json" }) }, body: body && JSON.stringify(body) });
    } catch { throw new Error("GitHub could not be reached. Check your connection and try again."); }
    if (answer.ok) return answer.status === 204 ? null : answer.json();
    const detail = await answer.json().then((j) => j.message, () => "");
    throw Object.assign(new Error(/rate limit/i.test(detail) ? "GitHub's limit for requests is used up for now. Try again in an hour." : PROBLEMS[answer.status]?.({ repository }) || `GitHub answered ${answer.status}: ${detail || "no reason given"}.`), { status: answer.status, detail });
  };
}
const decode = (base64) => new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

// Checks the name, the branch and that the token can write. The small blob it makes belongs to no commit.
export async function check(config) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(config.repository)) throw new Error("Write the repository as owner/name.");
  const api = client(config);
  await api("GET", "");
  try { await api("GET", `/git/ref/heads/${encodeURIComponent(config.branch)}`); } catch (error) { throw error.status === 404 ? new Error(`${config.repository} has no branch called ${config.branch}.`) : error; }
  await api("POST", "/git/blobs", { content: "The CV editor can write here.\n", encoding: "utf-8" });
}

// Commits the changed files. Stops with error.conflicts when GitHub has newer versions of them, unless told to replace them.
export async function publish(config, store, message, { replace = false } = {}) {
  const api = client(config), branch = encodeURIComponent(config.branch), data = finished(store.draft), base = finished(store.base), changed = store.changed();
  if (!changed.length) throw new Error("There is nothing to publish.");
  for (let attempt = 1; ; attempt++) {
    const head = (await api("GET", `/git/ref/heads/${branch}`)).object.sha, tree = (await api("GET", `/git/commits/${head}`)).tree.sha;
    const now = Object.fromEntries(await Promise.all(changed.map(async (f) => [f, await api("GET", `/contents/_data/${f}.yml?ref=${head}`).then((r) => decode(r.content), (e) => { if (e.status === 404) return ""; throw e; })])));
    if (!replace) {
      const conflicts = [];
      for (const f of changed) { if (!now[f]) continue; const there = await readYaml(now[f]).catch(() => undefined), shape = finished({ ...base, [f]: there ?? (Array.isArray(base[f]) ? [] : {}) })[f]; if (!same(shape, base[f]) && !same(shape, data[f])) conflicts.push(f); }
      if (conflicts.length) throw Object.assign(new Error("Newer versions on GitHub"), { conflicts });
    }
    const files = await Promise.all(changed.map(async (f) => ({ path: `_data/${f}.yml`, mode: "100644", type: "blob", content: await toYaml(f, data[f], headerOf(now[f])) })));
    const newTree = await api("POST", "/git/trees", { base_tree: tree, tree: files });
    const commit = await api("POST", "/git/commits", { message, tree: newTree.sha, parents: [head] });
    try {
      await api("PATCH", `/git/refs/heads/${branch}`, { sha: commit.sha, force: false });
    } catch (error) {
      // Someone else committed in the meantime: start again from their commit.
      if ([409, 422].includes(error.status) && /fast.?forward|reference/i.test(error.detail) && attempt < 3) continue;
      if (error.status === 422 || error.status === 409) throw new Error(`GitHub did not accept the commit on ${config.branch}: ${error.detail || "no reason given"}. If the branch is protected, publish to another branch.`);
      throw error;
    }
    return { sha: commit.sha, url: commit.html_url || `https://github.com/${config.repository}/commit/${commit.sha}`, data, files: changed, lostComments: changed.filter((f) => hasInnerComments(now[f])) };
  }
}
