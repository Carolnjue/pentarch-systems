<?php
// Pentarch Pulse dashboard (private link).
$KEY = trim((string)@file_get_contents(__DIR__ . '/data/.key'));
if ($KEY === '') { http_response_code(404); exit('Not found'); }
if (!hash_equals($KEY, (string)($_GET['k'] ?? ''))) { http_response_code(404); exit('Not found'); }
header('X-Robots-Tag: noindex, nofollow');
$days = max(1, min(90, (int)($_GET['d'] ?? 7)));
$only = preg_replace('/[^a-z0-9.\-]/', '', strtolower($_GET['s'] ?? ''));
$S = array();
for ($i = 0; $i < $days; $i++) {
  $f = __DIR__ . '/data/' . gmdate('Y-m-d', time() - 86400 * $i) . '.ndjson';
  if (!is_file($f)) continue;
  $h = fopen($f, 'r');
  while (($line = fgets($h)) !== false) {
    $r = json_decode($line, true); if (!$r) continue;
    $s = $r['s']; if ($only && $s !== $only) continue;
    if (!isset($S[$s])) $S[$s] = array('vis'=>array(),'views'=>0,'clicks'=>0,'kinds'=>array(),'pages'=>array(),'refs'=>array(),'dev'=>array(),'tz'=>array(),'ms'=>array(),'labels'=>array(),'daily'=>array());
    $x =& $S[$s]; $day = gmdate('m-d', $r['t'] + 10800);
    if ($r['e'] === 'view') { $x['views']++; $x['vis'][$r['v'].$day] = 1; $x['daily'][$day] = ($x['daily'][$day] ?? 0) + 1;
      $x['pages'][$r['p']] = ($x['pages'][$r['p']] ?? 0) + 1; $ref = $r['r'] ?: 'Direct or WhatsApp'; $x['refs'][$ref] = ($x['refs'][$ref] ?? 0) + 1;
      $x['dev'][$r['dev']] = ($x['dev'][$r['dev']] ?? 0) + 1; $tz = $r['tz'] ?: 'Unknown'; $x['tz'][$tz] = ($x['tz'][$tz] ?? 0) + 1; }
    elseif ($r['e'] === 'click') { $x['clicks']++; $k = $r['k'] ?: 'link'; $x['kinds'][$k] = ($x['kinds'][$k] ?? 0) + 1; $lb = $k.' · '.$r['l']; $x['labels'][$lb] = ($x['labels'][$lb] ?? 0) + 1; }
    elseif ($r['e'] === 'leave' && $r['ms'] > 0 && $r['ms'] < 3600000) { $x['ms'][] = $r['ms']; }
    unset($x);
  }
  fclose($h);
}
uasort($S, function ($a, $b) { return count($b['vis']) - count($a['vis']); });
function top($a, $n = 6) { arsort($a); return array_slice($a, 0, $n, true); }
function e($s) { return htmlspecialchars((string)$s, ENT_QUOTES); }
$tot = array('vis'=>0,'views'=>0,'clicks'=>0,'act'=>0); foreach ($S as $x) { $tot['vis'] += count($x['vis']); $tot['views'] += $x['views']; $tot['clicks'] += $x['clicks']; $tot['act'] += ($x['kinds']['call'] ?? 0) + ($x['kinds']['whatsapp'] ?? 0) + ($x['kinds']['email'] ?? 0) + ($x['kinds']['form'] ?? 0) + ($x['kinds']['cart'] ?? 0); }
$base = '?k=' . urlencode($KEY);
?><!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>Pentarch Pulse</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Schibsted+Grotesk:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--ink:#14181f;--mut:#5d6573;--line:#dfe3e8;--bg:#f6f7f9;--card:#fff;--acc:#0b6e4f}
*{box-sizing:border-box}body{margin:0;font:15px/1.45 'Schibsted Grotesk',system-ui,sans-serif;color:var(--ink);background:var(--bg)}
header{background:#fff;border-bottom:1px solid var(--line);padding:14px 24px;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.brand{font-weight:700;letter-spacing:-.01em}.brand small{display:block;font-weight:500;color:var(--mut);font-size:12px}
nav{margin-left:auto;display:flex;gap:6px;flex-wrap:wrap}nav a{padding:6px 10px;border:1px solid var(--line);border-radius:6px;color:var(--ink);text-decoration:none;font-size:13px}nav a.on{background:var(--ink);color:#fff;border-color:var(--ink)}
main{max-width:1180px;margin:0 auto;padding:20px}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border:1px solid var(--line);background:#fff;border-radius:8px;overflow:hidden;margin-bottom:20px}
.kpis div{padding:16px 18px;border-right:1px solid var(--line)}.kpis div:last-child{border-right:0}.kpis b{display:block;font:600 26px 'IBM Plex Mono',monospace}.kpis span{color:var(--mut);font-size:13px}
table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:8px;overflow:hidden}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top;font-size:14px}th{font-size:12px;color:var(--mut);font-weight:600;text-transform:uppercase;letter-spacing:.04em;background:#fafbfc}
td.n{font-family:'IBM Plex Mono',monospace;white-space:nowrap}td small{display:block;color:var(--mut);font-size:12px;line-height:1.5}
a.site{color:var(--ink);font-weight:600}.note{color:var(--mut);font-size:13px;margin:14px 2px}
@media(max-width:760px){.kpis{grid-template-columns:1fr 1fr}.kpis div:nth-child(2){border-right:0}.kpis div:nth-child(-n+2){border-bottom:1px solid var(--line)}table,thead,tbody,tr,td,th{display:block}thead{display:none}tr{border-bottom:1px solid var(--line)}td{border:0;padding:6px 12px}}
</style></head><body>
<header><div class="brand">Pentarch Pulse<small>Visits and clicks across our sites · by Pentarch Systems</small></div>
<nav><?php foreach (array(1=>'Today',7=>'7 days',30=>'30 days',90=>'90 days') as $n=>$l): ?><a class="<?= $days==$n?'on':'' ?>" href="<?= e($base.'&d='.$n.($only?'&s='.$only:'')) ?>"><?= $l ?></a><?php endforeach; ?><?php if ($only): ?><a href="<?= e($base.'&d='.$days) ?>">All sites</a><?php endif; ?></nav></header>
<main>
<section class="kpis"><div><b><?= number_format($tot['vis']) ?></b><span>Visitors (daily unique)</span></div><div><b><?= number_format($tot['views']) ?></b><span>Page views</span></div><div><b><?= number_format($tot['clicks']) ?></b><span>Clicks</span></div><div><b><?= number_format($tot['act']) ?></b><span>Calls, WhatsApp, email, forms, cart</span></div></section>
<table><thead><tr><th>Site</th><th>Visitors</th><th>Views</th><th>Clicks</th><th>Top pages</th><th>Sources</th><th>What people clicked</th><th>Avg time</th></tr></thead><tbody>
<?php if (!$S): ?><tr><td colspan="8">No visits recorded yet for this period.</td></tr><?php endif; ?>
<?php foreach ($S as $s => $x): $avg = $x['ms'] ? round(array_sum($x['ms'])/count($x['ms'])/1000) : 0; ?>
<tr><td><a class="site" href="<?= e($base.'&d='.$days.'&s='.$s) ?>"><?= e($s) ?></a><small><?php foreach (top($x['dev'],2) as $k=>$v) echo e($k).' '.$v.' · '; ?></small></td>
<td class="n"><?= count($x['vis']) ?></td><td class="n"><?= $x['views'] ?></td><td class="n"><?= $x['clicks'] ?></td>
<td><?php foreach (top($x['pages'],5) as $k=>$v) echo '<small>'.e($k).' — '.$v.'</small>'; ?></td>
<td><?php foreach (top($x['refs'],4) as $k=>$v) echo '<small>'.e($k).' — '.$v.'</small>'; ?></td>
<td><?php foreach (top($x['labels'],5) as $k=>$v) echo '<small>'.e($k).' — '.$v.'</small>'; ?></td>
<td class="n"><?= $avg ? floor($avg/60).'m '.($avg%60).'s' : '—' ?></td></tr>
<?php endforeach; ?></tbody></table>
<p class="note">Counts only real browsers that ran the page script; bots and crawlers are excluded. No cookies are set and no IP addresses are stored. Time zone stands in for country.</p>
</main></body></html>
