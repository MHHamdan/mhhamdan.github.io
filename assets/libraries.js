// The three outside libraries, loaded only when they are needed. Each is pinned to one version, and the
// browser refuses a file that does not match its hash. To update one, change the version and the hash:
//   curl -s <url> | openssl dgst -sha384 -binary | base64
const CDN = "https://cdn.jsdelivr.net/npm/";
const LIBRARIES = {
  docx: { url: CDN + "docx@9.22.0/dist/index.iife.js", hash: "sha384-S0MwY4oBATcPI39cpFWFKtdK1myWvRzf+exfy17TQ8mrNn/BCDf5pq52T5iZ/Mld", name: "docx" },
  yaml: { url: CDN + "js-yaml@5.6.2/dist/browser/js-yaml.umd.min.js", hash: "sha384-M/Efx4j8YnldnszxpCKxbporbu2CZmPWcRu0/ZiLqlw9sAzfoMOeHLzLSlsW3dtm", name: "jsyaml" },
  liquid: { url: CDN + "liquidjs@10.31.2/dist/liquid.browser.min.js", hash: "sha384-hZgvUHfS7tFDFjxobzs4dfwdUF7zNMGsXH+g3VUx/4+AAiRW+KMGolD1I95nJoqk", name: "liquidjs" },
};
const loading = {};

export function library(id) {
  const { url, hash, name } = LIBRARIES[id];
  loading[id] ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    Object.assign(script, { src: url, integrity: hash, crossOrigin: "anonymous", referrerPolicy: "no-referrer" });
    script.onload = () => resolve(window[name]);
    script.onerror = () => { script.remove(); delete loading[id]; reject(new Error(`Could not load ${new URL(url).pathname.split("/")[2]} from ${new URL(url).host}. Check your connection, or whether a blocker stops that address.`)); };
    document.head.append(script);
  });
  return loading[id];
}
