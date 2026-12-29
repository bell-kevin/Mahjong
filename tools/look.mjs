// Opens the site built from main and the one built with the updates, and compares what a visitor sees.
import { spawn, execFileSync } from 'node:child_process';
async function read(out, port) {
  const p = spawn('npx', ['vite', 'preview', '--outDir', out, '--port', String(port), '--strictPort'], { detached: true });
  let log = ''; p.stdout.on('data', d => log += d); p.stderr.on('data', d => log += d);
  let url;
  for (let i = 0; i < 60 && !url; i++) { await new Promise(r => setTimeout(r, 500)); url = log.replace(/\x1b\[[0-9;]*m/g, '').match(/http:\/\/localhost:\d+\S*/)?.[0]; }
  if (!url) { process.kill(-p.pid); throw new Error('no preview: ' + log); }
  try {
    return execFileSync('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--window-size=390,844', '--virtual-time-budget=8000', '--dump-dom', url], { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'ignore'] });
  } finally { try { process.kill(-p.pid); } catch {} }
}
const text = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<head>[\s\S]*?<\/head>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tags = h => (h.replace(/<head>[\s\S]*?<\/head>/, '').match(/<[a-z]/g) || []).length;
const [a, b] = [await read(process.argv[2], 4201), await read(process.argv[3], 4202)];
const [ta, tb] = [text(a), text(b)];
console.log(`LOOK main: ${tags(a)} elements, ${ta.length} letters | updated: ${tags(b)} elements, ${tb.length} letters | words ${ta === tb ? 'the same' : 'DIFFERENT'}`);
console.log('LOOK starts: ' + tb.slice(0, 160));
if (ta !== tb) { let i = 0; while (ta[i] === tb[i]) i++; console.log('LOOK main at the difference: ' + ta.slice(Math.max(0, i - 40), i + 120)); console.log('LOOK updated at the difference: ' + tb.slice(Math.max(0, i - 40), i + 120)); }
if (tb.length < 20 || tags(b) < 5) { console.log('LOOK EMPTY PAGE'); process.exit(1); }
