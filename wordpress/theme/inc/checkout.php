<?php
/**
 * Panier : le tiroir du site (main.js) envoie son contenu ici au clic sur « Commander ».
 * Le panier WooCommerce est remplacé par ce contenu, puis on passe au paiement (Stripe, TWINT…).
 * Les pièces sont uniques : WooCommerce refuse d'ajouter une pièce vendue entre-temps et l'indique.
 */
defined('ABSPATH') || exit;

/**
 * Mode « Bientôt disponible » de WooCommerce (WooCommerce > Réglages > Visibilité du site) :
 * - « Tout le site » : les visiteurs ne voient que la page d'attente, partout ;
 * - « Pages de la boutique uniquement » : seuls le panier et le paiement restent en attente,
 *   le reste du site (accueil, catégories, fiches produit) est visible par tous.
 * Passer la boutique « En ligne » ouvre tout, paiement compris.
 */
add_filter('woocommerce_coming_soon_exclude', function ($excluded) {
	if ($excluded) return true;
	if (get_option('woocommerce_store_pages_only') !== 'yes') return false;
	return !(function_exists('is_cart') && (is_cart() || is_checkout()));
});

add_action('wp_loaded', function () {
	if (empty($_POST['kus_items']) || !is_array($_POST['kus_items']) || !function_exists('WC') || !WC()->cart) return;

	$cart = WC()->cart;
	$cart->empty_cart();
	foreach (wp_unslash($_POST['kus_items']) as $id => $qty) {
		$id = absint($id);
		$qty = max(1, min(99, absint($qty)));
		if ($id && get_post_type($id) === 'product') $cart->add_to_cart($id, $qty);
	}
	if (WC()->session && !WC()->session->has_session()) WC()->session->set_customer_session_cookie(true);

	wp_safe_redirect($cart->is_empty() ? wc_get_cart_url() : wc_get_checkout_url());
	exit;
}, 20);

/**
 * Page d'attente aux couleurs de KUS (coming-soon.php du thème) quand tout le site est « Bientôt disponible ».
 * WooCommerce propose sinon son propre modèle de bloc, qui a la priorité sur le fichier du thème.
 * En mode « pages de la boutique uniquement », WooCommerce garde son modèle (panier et paiement).
 */
add_filter('coming-soon_template', function ($template) {
	$file = get_template_directory() . '/coming-soon.php';
	return file_exists($file) ? $file : $template;
});
