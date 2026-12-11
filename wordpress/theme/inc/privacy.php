<?php
/**
 * Protection des données (nLPD suisse, RGPD européen) et sécurité de base.
 * - aucune donnée des visiteurs envoyée à des tiers sans nécessité (pas de Gravatar, pas de suivi de provenance) ;
 * - espace client réduit à l'utile ;
 * - en-têtes de sécurité, pas d'énumération des comptes, pas de XML-RPC.
 */
defined('ABSPATH') || exit;

/* ---------- Espace client : pas de « Téléchargements » (aucun produit téléchargeable) ---------- */
add_filter('woocommerce_account_menu_items', function ($items) {
	unset($items['downloads']);
	return $items;
});

/* ---------- Aucun appel à des tiers pour les visiteurs ---------- */
// Gravatar (serveurs d'Automattic aux États-Unis) : pas d'avatars sur le site public
add_filter('pre_option_show_avatars', fn() => is_admin() ? false : '0');
// Suivi de la provenance des commandes de WooCommerce (cookies sbjs_*) : désactivé
add_filter('wc_order_attribution_allow_tracking', '__return_false');
// Pas d'envoi de statistiques d'usage à WooCommerce
add_filter('pre_option_woocommerce_allow_tracking', fn() => 'no');

/* ---------- Sécurité ---------- */
add_action('send_headers', function () {
	if (is_admin()) return;
	header('X-Content-Type-Options: nosniff');
	header('X-Frame-Options: SAMEORIGIN');
	header('Referrer-Policy: strict-origin-when-cross-origin');
	header('Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()');
});

// Version de WordPress non affichée
remove_action('wp_head', 'wp_generator');
add_filter('the_generator', '__return_empty_string');

// XML-RPC (cible fréquente d'attaques par mot de passe) désactivé
add_filter('xmlrpc_enabled', '__return_false');
add_filter('wp_headers', function ($h) { unset($h['X-Pingback']); return $h; });

// Pas de liste publique des comptes (/wp-json/wp/v2/users, ?author=1)
add_filter('rest_endpoints', function ($endpoints) {
	if (is_user_logged_in()) return $endpoints;
	unset($endpoints['/wp/v2/users'], $endpoints['/wp/v2/users/(?P<id>[\d]+)']);
	return $endpoints;
});
add_action('template_redirect', function () {
	if (!is_user_logged_in() && (is_author() || isset($_GET['author']))) {
		wp_safe_redirect(home_url('/'), 301);
		exit;
	}
});

