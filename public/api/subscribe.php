<?php
// Newsletter proxy for Sender.net. Keeps the API token off the static site.
// Credentials live OUTSIDE public_html (the deploy rsyncs with --delete):
//   /home/foggyhex/sender-config.php  ->  <?php return ['token' => '...', 'group_id' => '...'];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function respond(int $status, string $code): void
{
    http_response_code($status);
    echo json_encode(['ok' => $status === 200, 'code' => $code]);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(405, 'method_not_allowed');
}

// Same-origin only.
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '' && !in_array($origin, ['https://foggyhexbcn.com', 'https://www.foggyhexbcn.com'], true)) {
    respond(403, 'forbidden');
}

$body = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($body)) {
    respond(400, 'invalid_request');
}

// Honeypot: bots fill it, humans never see it. Pretend success.
if (!empty($body['website'])) {
    respond(200, 'subscribed');
}

$email = trim((string) ($body['email'] ?? ''));
if ($email === '' || strlen($email) > 254 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(422, 'invalid_email');
}

$config = @include dirname($_SERVER['DOCUMENT_ROOT']) . '/sender-config.php';
if (!is_array($config) || empty($config['token'])) {
    error_log('subscribe.php: sender-config.php missing or without token');
    respond(500, 'server_error');
}

$payload = ['email' => $email];
if (!empty($config['group_id'])) {
    $payload['groups'] = [(string) $config['group_id']];
}

$ch = curl_init('https://api.sender.net/v2/subscribers');
curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_POSTFIELDS => json_encode($payload),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 10,
    CURLOPT_HTTPHEADER => [
        'Authorization: Bearer ' . $config['token'],
        'Content-Type: application/json',
        'Accept: application/json',
    ],
]);
$response = curl_exec($ch);
$status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
curl_close($ch);

if ($response === false || $status < 200 || $status >= 300) {
    error_log('subscribe.php: Sender responded ' . $status . ' ' . substr((string) $response, 0, 300));
    respond($status === 422 ? 422 : 502, $status === 422 ? 'invalid_email' : 'upstream_error');
}

respond(200, 'subscribed');
