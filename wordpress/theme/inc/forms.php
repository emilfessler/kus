<?php
/**
 * Formulaires du site (contact, newsletter), envoyés par main.js à /wp-json/kus/v1/form.
 * - contact : e-mail à Heike (réponse directe possible : « Répondre à » = le visiteur) ;
 * - newsletter : adresse enregistrée sur le site (Outils › Inscrits newsletter, export CSV
 *   à importer dans Infomaniak Newsletter) + e-mail de notification.
 * Protections : champ piège invisible, limite d'envois par adresse IP.
 */
defined('ABSPATH') || exit;

const KUS_FORM_TO = 'heike@kus.design';

add_action('rest_api_init', function () {
	register_rest_route('kus/v1', '/form', [
		'methods'             => 'POST',
		'permission_callback' => '__return_true',
		'callback'            => 'kus_form_submit',
	]);
});

function kus_form_submit(WP_REST_Request $r) {
	// champ piège : rempli par les robots seulement -> réponse « ok » sans rien faire
	if (trim((string) $r->get_param('site')) !== '') return ['ok' => true];

	$ip  = $_SERVER['REMOTE_ADDR'] ?? '';
	$key = 'kus_form_' . md5($ip);
	$n   = (int) get_transient($key);
	if ($n >= 8) return new WP_Error('kus_limit', 'Trop d’envois, réessayez plus tard.', ['status' => 429]);
	set_transient($key, $n + 1, 30 * MINUTE_IN_SECONDS);

	$email = sanitize_email((string) $r->get_param('email'));
	if (!is_email($email)) return new WP_Error('kus_email', 'Adresse e-mail invalide.', ['status' => 400]);

	$type = $r->get_param('type') === 'contact' ? 'contact' : 'newsletter';
	$site = wp_parse_url(home_url(), PHP_URL_HOST);

	if ($type === 'contact') {
		$prenom  = sanitize_text_field((string) $r->get_param('prenom'));
		$nom     = sanitize_text_field((string) $r->get_param('nom'));
		$message = sanitize_textarea_field((string) $r->get_param('message'));
		if ($prenom === '') return new WP_Error('kus_prenom', 'Prénom manquant.', ['status' => 400]);
		$name = trim($prenom . ' ' . $nom);
		$body = "Message reçu depuis le formulaire de contact de {$site}\n\n"
			. "Nom : {$name}\nE-mail : {$email}\n\n"
			. ($message !== '' ? $message : '(pas de message)') . "\n";
		$sent = wp_mail(KUS_FORM_TO, 'Message du site — ' . $name, $body, [
			'Reply-To: ' . str_replace(["\r", "\n", '<', '>'], '', $name) . ' <' . $email . '>',
		]);
		if (!$sent) return new WP_Error('kus_mail', 'Envoi impossible.', ['status' => 500]);
		return ['ok' => true];
	}

	// newsletter
	$list = get_option('kus_newsletter', []);
	if (!is_array($list)) $list = [];
	$lower = strtolower($email);
	if (!isset($list[$lower])) {
		$list[$lower] = current_time('mysql');
		update_option('kus_newsletter', $list, false);
		wp_mail(KUS_FORM_TO, 'Nouvelle inscription à la newsletter',
			"Nouvelle inscription à la newsletter sur {$site} :\n\n{$email}\n\n"
			. "Liste complète et export : " . admin_url('tools.php?page=kus-newsletter') . "\n");
	}
	return ['ok' => true];
}

/* ---------- Outils › Inscrits newsletter (liste + export CSV) ---------- */
add_action('admin_menu', function () {
	add_management_page('Inscrits newsletter', 'Inscrits newsletter', 'manage_woocommerce', 'kus-newsletter', 'kus_newsletter_page');
});

add_action('admin_init', function () {
	if (($_GET['page'] ?? '') !== 'kus-newsletter' || !isset($_GET['csv'])) return;
	if (!current_user_can('manage_woocommerce')) return;
	check_admin_referer('kus_newsletter_csv');
	$list = (array) get_option('kus_newsletter', []);
	nocache_headers();
	header('Content-Type: text/csv; charset=utf-8');
	header('Content-Disposition: attachment; filename=inscrits-newsletter-kus.csv');
	$out = fopen('php://output', 'w');
	fputcsv($out, ['email', 'date']);
	foreach ($list as $email => $date) fputcsv($out, [$email, $date]);
	fclose($out);
	exit;
});

function kus_newsletter_page(): void {
	$list = (array) get_option('kus_newsletter', []);
	arsort($list);
	echo '<div class="wrap"><h1>Inscrits newsletter</h1>';
	echo '<p>' . count($list) . ' inscription(s) depuis le site. Exporter le fichier puis l’importer dans Infomaniak Newsletter.</p>';
	echo '<p><a class="button button-primary" href="' . esc_url(wp_nonce_url(admin_url('tools.php?page=kus-newsletter&csv=1'), 'kus_newsletter_csv')) . '">Télécharger le CSV</a></p>';
	if ($list) {
		echo '<table class="widefat striped" style="max-width:640px"><thead><tr><th>E-mail</th><th>Date</th></tr></thead><tbody>';
		foreach ($list as $email => $date) echo '<tr><td>' . esc_html($email) . '</td><td>' . esc_html($date) . '</td></tr>';
		echo '</tbody></table>';
	}
	echo '</div>';
}
