import { completedMatches } from '../logic/statistics.js';

const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;

export function duprText(session) {
  const done = completedMatches(session.matches || []);
  const head = `PREPARED FOR MANUAL DUPR ENTRY\n${session.name || 'Session'} — ${new Date(session.startedAt || Date.now()).toLocaleDateString()}\n`;
  if (!done.length) return head + '\nNo completed matches yet.';
  const lines = done.map((m, i) => {
    const w = m.result.t1Score > m.result.t2Score ? 1 : 2;
    return `Game ${i + 1} (R${m.round}, Court ${m.court})\n` +
      `  Team 1: ${m.team1Names.join(' & ')} — ${m.result.t1Score}\n` +
      `  Team 2: ${m.team2Names.join(' & ')} — ${m.result.t2Score}\n` +
      `  Winner: Team ${w}`;
  });
  return head + '\n' + lines.join('\n\n');
}

export function duprCsv(session) {
  const done = completedMatches(session.matches || []);
  const rows = [['date', 'round', 'court', 'team1_player1', 'team1_player2', 'team2_player1', 'team2_player2', 'team1_score', 'team2_score', 'winner']];
  const date = new Date(session.startedAt || Date.now()).toISOString().slice(0, 10);
  for (const m of done) {
    rows.push([date, m.round, m.court, m.team1Names[0], m.team1Names[1], m.team2Names[0], m.team2Names[1],
      m.result.t1Score, m.result.t2Score, m.result.t1Score > m.result.t2Score ? 'team1' : 'team2']);
  }
  return rows.map(r => r.map(esc).join(',')).join('\n');
}

export function playersCsv(players) {
  const rows = [['name', 'dupr', 'archived', 'guest', 'notes']];
  for (const p of players) rows.push([p.name, p.dupr, p.archived ? 1 : 0, p.guest ? 1 : 0, p.notes || '']);
  return rows.map(r => r.map(esc).join(',')).join('\n');
}

export function parsePlayersCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const parseLine = l => {
    const out = []; let cur = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) { if (c === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
      else if (c === '"') q = true;
      else if (c === ',') { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur);
    return out;
  };
  const header = parseLine(lines[0]).map(h => h.trim().toLowerCase());
  const nameI = header.indexOf('name'), duprI = header.indexOf('dupr');
  const start = nameI >= 0 ? 1 : 0;
  return lines.slice(start).map(l => {
    const c = parseLine(l);
    const name = (nameI >= 0 ? c[nameI] : c[0] || '').trim();
    const dupr = parseFloat(nameI >= 0 ? c[duprI] : c[1]) || 3.0;
    return name ? { name, dupr } : null;
  }).filter(Boolean);
}

export async function shareOrDownload(filename, text, mime = 'text/plain') {
  const file = new File([text], filename, { type: mime });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: filename }); return 'shared'; } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
