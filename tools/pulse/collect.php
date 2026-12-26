<?php
// Pentarch Pulse collector: first-party, cookie-free visit and click analytics.
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit; }
$ua = substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 300);
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|headless|phantom|python|curl|wget|lighthouse|pagespeed|preview|monitor|scrapy|httpclient/i', $ua)) { http_response_code(204); exit; }
$raw = file_get_contents('php://input', false, null, 0, 4096);
$d = json_decode($raw, true);
if (!is_array($d) || empty($d['s']) || empty($d['e'])) { http_response_code(400); exit; }
$host = strtolower(preg_replace('/[^a-z0-9.\-]/i', '', (string)$d['s']));
$allowed = '/(^|\.)(pentarchcommunications\.com|pentarchsystemssolutions\.co\.ke|pss\.africa|zingirapesa\.com|dynamicsmartsystems\.com|glamourvinecollege\.com|laqimautoworld\.com|lfesolutions\.co\.ke|rarcconsulting\.com|pentarchtraininginstitute\.co\.ke|daleagro\.com)$/';
if (!preg_match($allowed, $host)) { http_response_code(204); exit; }
$ip = $_SERVER['REMOTE_ADDR'] ?? '';
$day = gmdate('Y-m-d');
$salt = @file_get_contents(__DIR__ . '/data/.salt');
if (!$salt) { @mkdir(__DIR__ . '/data', 0750, true); $salt = bin2hex(random_bytes(16)); @file_put_contents(__DIR__ . '/data/.salt', $salt); }
$visitor = substr(hash('sha256', $salt . $day . $ip . $ua . $host), 0, 16); // daily rotating, no cookies, no raw IP stored
$mobile = preg_match('/Mobile|Android|iPhone/i', $ua) ? 'mobile' : 'desktop';
$row = array(
  't' => time(), 's' => $host, 'v' => $visitor, 'e' => substr(preg_replace('/[^a-z_]/', '', (string)$d['e']), 0, 20),
  'p' => substr((string)($d['p'] ?? '/'), 0, 200), 'r' => substr((string)($d['r'] ?? ''), 0, 200),
  'l' => substr((string)($d['l'] ?? ''), 0, 120), 'k' => substr((string)($d['k'] ?? ''), 0, 20),
  'tz' => substr((string)($d['tz'] ?? ''), 0, 40), 'dev' => $mobile, 'ms' => (int)($d['ms'] ?? 0),
);
@file_put_contents(__DIR__ . '/data/' . $day . '.ndjson', json_encode($row, JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND | LOCK_EX);
http_response_code(204);
