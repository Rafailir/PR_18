import { readdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const [siteUrl, output] = process.argv.slice(2);
let base;
try {
  base = new URL(siteUrl);
  if (!['https:', 'http:'].includes(base.protocol) || base.search || base.hash || base.username || base.password) {
    throw new Error('В URL допустимы только адрес сайта и путь к нему.');
  }
} catch {
  console.error('Укажите полный адрес корня сайта: node tools/sitemap.mjs <URL> [выходной-файл]');
  process.exit(1);
}

base.pathname = base.pathname.replace(/\/*$/, '/');
const root = new URL('../', import.meta.url);
const pages = (await readdir(root)).filter(name => name.endsWith('.html')).sort();
const escapeXml = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const entries = pages.map(name => new URL(name === 'index.html' ? './' : name, base).href);
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
  + '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  + entries.map(url => '  <url><loc>' + escapeXml(url) + '</loc></url>\n').join('')
  + '</urlset>\n';
const destination = output ? resolve(output) : fileURLToPath(new URL('sitemap.xml', root));
await writeFile(destination, xml, 'utf8');
console.log(entries.length + ' страниц → ' + destination);