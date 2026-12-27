const path = require('node:path');
const base = 'http://127.0.0.1:17428/';
const pages = {dashboard: base+'dashboard/', installer: base+'installer/', files: base+'smartrosary-filemanager/'};

function asset(root, url) {
  if (!url.startsWith(base)) return;
  let name;
  try { name = decodeURIComponent(new URL(url).pathname); } catch { return; }
  if (!/^\/(dashboard|installer|smartrosary-filemanager)\//.test(name) || /[\\:\0]/.test(name) ||
      name.split('/').some(part => part.startsWith('.'))) return;
  return path.join(root, name, name.endsWith('/') ? 'index.html' : '');
}

function route(value) {
  if (!URL.canParse(value)) return;
  const url = new URL(value);
  if (url.username || url.password) return;
  const local = value.startsWith(base);
  const published = url.origin === 'https://drlechk.github.io';
  if (local && url.pathname === '/smartrosary/app.html')
    return {external:'https://drlechk.github.io'+url.pathname+url.search+url.hash};
  if (local && url.pathname === '/smartrosary-filemanager/')
    return {page:'files',search:url.search};
  if (local || published) {
    for (const [page, slug] of [['installer','web-installer'],['dashboard','dashboard']]) {
      const prefix = local ? '/' + page + '/' : '/smartrosary-' + slug + '/';
      if (url.pathname === prefix || url.pathname === prefix+'index.html')
        return {page, hash:url.hash, search:url.search};
    }
  }
  if (url.protocol === 'https:' && !url.port) return {external:url.href};
}

// The builds retain their original URLs and bytes. Serve their published release
// dependencies from the same package as the UI, including the offline NoSleep script.
function bundled(url) {
  const installer = 'https://drlechk.github.io/smartrosary-web-installer/';
  if (url.startsWith(installer)) return pages.installer + url.slice(installer.length);
  if (url === 'https://drlechk.github.io/smartrosary-intentions/intentions-data.json')
    return pages.installer + 'intentions/intentions-data.json';
  if (url === 'https://lib.arvancloud.ir/nosleep/0.91.0/NoSleep.min.js')
    return pages.dashboard + 'vendor/nosleep.js';
}

// Only selected public media may be fetched. External documents open in the browser.
function allowNetwork({url, destination, method}) {
  if (!['GET','HEAD'].includes(method) || !['','image','audio','video'].includes(destination)) return false;
  return url.startsWith('https://raw.githubusercontent.com/drlechk/smartrosary-wallpaper/main/') ||
    url.startsWith('https://drlechk.github.io/smartrosary-audio/');
}
module.exports = {base, pages, asset, route, bundled, allowNetwork};
