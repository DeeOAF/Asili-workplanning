const fs = require('fs');
const t = fs.readFileSync('src/template.html', 'utf8');
// Real Odoo duka sales (src/odoo-data.js, not in git) go only into the claude.ai copy; the public site gets none.
const ODOO = fs.existsSync('src/odoo-data.js') ? fs.readFileSync('src/odoo-data.js', 'utf8') : '';
const CALD = fs.existsSync('src/cal-data.js') ? fs.readFileSync('src/cal-data.js', 'utf8') : '';
const out = t.replace('%CSS%', () => fs.readFileSync('src/style.css', 'utf8'))
  .replace('%ENGINE%', () => fs.readFileSync('src/engine.js', 'utf8'))
  .replace('%APP%', () => fs.readFileSync('src/app.js', 'utf8'));
// Vercel serves index.html at the site root
fs.writeFileSync('index.html', out.replace('%ODOO%', '').replace('%CAL%', ''));
console.log('built index.html', out.length, 'bytes');

// Shareable copy for a claude.ai Artifact: the host adds the doctype, <html>, <head> and viewport,
// and only allows Google Fonts from outside, so drop our skeleton lines and embed the logo.
const LOGO = 'assets/tupande-by-oaf-horizontal.png';
const logo = 'data:image/png;base64,' + fs.readFileSync(LOGO).toString('base64');
const art = out.replace('%ODOO%', () => ODOO).replace('%CAL%', () => CALD)
  .replace(/^<!doctype html>\n<html[^>]*>\n<meta charset="utf-8">\n<meta name="viewport"[^>]*>\n/, '')
  .split(LOGO).join(logo);
if (art.startsWith('<!doctype') || art.includes('src="' + LOGO)) throw new Error('artifact build: skeleton or logo path left in');
fs.writeFileSync('work-planning.artifact.html', art);
console.log('built work-planning.artifact.html', art.length, 'bytes');
