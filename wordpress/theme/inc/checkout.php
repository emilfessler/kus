<?php
/**
 * Panier : le tiroir du site (main.js) envoie son contenu ici au clic sur « Commander ».
 * Le panier WooCommerce est remplacé par ce contenu, puis on passe au paiement (Stripe, TWINT…).
 * Les pièces sont uniques : WooCommerce refuse d'ajouter une pièce vendue entre-temps et l'indique.
 */
defined('ABSPATH') || exit;

/**
 * Mode « Bientôt disponible » de WooCommerce : seuls le panier et le paiement restent en attente,
 * le reste du site (accueil, catégories, fiches produit) est visible par tous.
 * Passer la boutique « En ligne » (WooCommerce > Réglages > Visibilité du site) ouvre aussi le paiement.
 */
add_filter('woocommerce_coming_soon_exclude', function ($excluded) {
	if ($excluded) return true;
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
