<?php
/**
 * Édition sur le site : connectée, la cliente modifie une pièce directement sur sa fiche
 * (titre, description, prix, caractéristiques, couleurs, photos), telle que les visiteurs la verront.
 * Côté navigateur : editor/editeur.js + editeur.css (chargés seulement pour les comptes qui peuvent modifier).
 * Côté serveur : deux routes REST, kus/v1/products (créer) et kus/v1/products/<id> (enregistrer).
 */
defined('ABSPATH') || exit;

function kus_can_edit(): bool {
	return is_user_logged_in() && current_user_can('edit_products');
}

/* ---------- Médiathèque (choix des photos) sur la fiche produit ---------- */
add_action('wp_enqueue_scripts', function () {
	if (kus_can_edit() && function_exists('is_product') && is_product()) wp_enqueue_media();
}, 110);

/**
 * Réglages de l'éditeur (dans <head>, lus aussi par produit.js) et ses fichiers (en fin de page, après main.js).
 * @return array{0:string,1:string} [head, foot]
 */
function kus_editor_assets(string $file): array {
	if (!kus_can_edit() || !in_array($file, ['produit.html', 'categorie.html'], true)) return ['', ''];
	$cfg = [
		'rest'    => esc_url_raw(rest_url('kus/v1/')),
		'nonce'   => wp_create_nonce('wp_rest'),
		'page'    => $file === 'produit.html' ? 'produit' : 'categorie',
		'publish' => current_user_can('publish_products'),
		'admin'   => admin_url('edit.php?post_type=product'),
		'media'   => esc_url_raw(rest_url('wp/v2/media')),
		'auto'    => isset($_GET['kus-edit']),
	];
	if ($file === 'produit.html') {
		$p = wc_get_product(get_queried_object_id());
		if ($p && current_user_can('edit_post', $p->get_id())) $cfg['product'] = kus_product_item($p, true);
	}
	$ver = (string) filemtime(KUS_DIR . '/editor/editeur.js');
	return [
		'<link rel="stylesheet" href="' . esc_url(KUS_URI . '/editor/editeur.css?v=' . $ver) . '">' . "\n"
		. '<script>window.KUS_EDIT=' . wp_json_encode($cfg, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . ";</script>\n",
		'<script src="' . esc_url(KUS_URI . '/editor/editeur.js?v=' . $ver) . '"></script>' . "\n",
	];
}

/** Adresse d'une pièce : sa page publique, ou son aperçu si c'est un brouillon. */
function kus_product_link(int $id): string {
	return get_post_status($id) === 'publish' ? get_permalink($id) : get_preview_post_link($id);
}

/* ---------- Routes REST ---------- */
add_action('rest_api_init', function () {
	register_rest_route('kus/v1', '/products', [
		'methods' => 'POST',
		'permission_callback' => fn() => current_user_can('edit_products'),
		'callback' => 'kus_rest_create',
	]);
	register_rest_route('kus/v1', '/products/(?P<id>\d+)', [
		'methods' => 'POST',
		'permission_callback' => fn(WP_REST_Request $r) => current_user_can('edit_post', (int) $r['id']),
		'callback' => 'kus_rest_save',
	]);
});

/** Nouvelle pièce (brouillon), dans la catégorie de la page d'où on vient. */
function kus_rest_create(WP_REST_Request $r) {
	$id = kus_new_piece((string) $r['cat']);
	return ['id' => $id, 'url' => kus_edit_link($id)];
}

/** Fiche d'une pièce ouverte directement en édition sur le site. */
function kus_edit_link(int $id): string {
	return add_query_arg('kus-edit', '1', kus_product_link($id));
}

function kus_new_piece(string $cat_slug = ''): int {
	$product = new WC_Product_Simple();
	$product->set_name('Nouvelle pièce');
	$product->set_status('draft');
	$product->set_sold_individually(true);
	$product->set_manage_stock(true);
	$product->set_stock_quantity(1);
	$product->set_stock_status('instock');
	$cat = get_term_by('slug', sanitize_key($cat_slug), 'product_cat');
	if ($cat) $product->set_category_ids([$cat->term_id]);
	return (int) $product->save();
}

/* ---------- Administration : on saisit et modifie les pièces sur la fiche elle-même ---------- */
// « Produits › Ajouter » (et « + Créer › Produit ») : brouillon créé puis ouvert sur le site, en édition.
// Le formulaire classique de WooCommerce reste accessible avec &classique=1.
add_action('load-post-new.php', function () {
	if (($_GET['post_type'] ?? '') !== 'product' || isset($_GET['classique'])) return;
	if (!current_user_can('edit_products')) return;
	wp_safe_redirect(kus_edit_link(kus_new_piece()));
	exit;
});

// Liste des produits : « Modifier sur le site » en premier, et le titre y mène aussi
add_filter('post_row_actions', function ($actions, $post) {
	if ($post->post_type !== 'product' || !current_user_can('edit_post', $post->ID)) return $actions;
	return ['kus_edit' => '<a href="' . esc_url(kus_edit_link($post->ID)) . '"><strong>Modifier sur le site</strong></a>'] + $actions;
}, 10, 2);

// Formulaire classique d'un produit : bouton pour revenir à l'édition sur la fiche
add_action('edit_form_top', function ($post) {
	if ($post->post_type !== 'product' || $post->post_status === 'auto-draft') return;
	echo '<p><a class="button button-primary" href="' . esc_url(kus_edit_link($post->ID)) . '">Modifier sur le site</a></p>';
});

/** Enregistre les champs envoyés par l'éditeur (seuls ceux présents sont modifiés). */
function kus_rest_save(WP_REST_Request $r) {
	$id = (int) $r['id'];
	$p = wc_get_product($id);
	if (!$p) return new WP_Error('kus_missing', 'Pièce introuvable', ['status' => 404]);
	$d = $r->get_json_params() ?: [];
	$has = fn($k) => array_key_exists($k, $d);
	$text = fn($k) => trim(sanitize_text_field((string) ($d[$k] ?? '')));

	if ($has('name') && $text('name') !== '') $p->set_name($text('name'));
	if ($has('desc')) $p->set_description(trim(sanitize_textarea_field((string) $d['desc'])));
	if ($has('price')) {
		$price = (float) $d['price'];
		$p->set_regular_price($price > 0 ? wc_format_decimal($price) : '');
	}
	if ($has('stock')) {
		$n = max(0, (int) $d['stock']);
		$p->set_manage_stock(true);
		$p->set_stock_quantity($n);
		$p->set_stock_status($n > 0 ? 'instock' : 'outofstock');
	}
	if ($has('cat')) {
		$cat = get_term_by('slug', sanitize_key((string) $d['cat']), 'product_cat');
		if ($cat) $p->set_category_ids([$cat->term_id]);
	}
	if ($has('images') && is_array($d['images'])) {
		$ids = array_values(array_filter(array_map('intval', $d['images']), fn($a) => $a && wp_attachment_is_image($a)));
		$p->set_image_id($ids[0] ?? 0);
		$p->set_gallery_image_ids(array_slice($ids, 1));
	}
	if ($has('status') && in_array($d['status'], ['publish', 'draft'], true)) {
		if ($d['status'] === 'draft' || current_user_can('publish_products')) {
			if ($d['status'] === 'publish' && get_post_status($id) !== 'publish') $p->set_slug(sanitize_title($p->get_name()));
			$p->set_status($d['status']);
		}
	}
	$p->save();

	$meta = ['type' => '_kus_type', 'year' => '_kus_year', 'movement' => '_kus_movement',
		'material' => '_kus_material', 'dims' => '_kus_dims', 'isNew' => '_kus_new', 'cut' => '_kus_cut'];
	foreach ($meta as $k => $key) {
		if (!$has($k)) continue;
		$v = $d[$k];
		if (is_bool($v)) $v = $v ? '1' : '';
		elseif ($k === 'year') $v = $v === '' || $v === null ? '' : (string) absint($v);
		elseif ($k === 'dims') $v = trim(sanitize_textarea_field((string) $v));
		else $v = trim(sanitize_text_field((string) $v));
		if ($v === '' || $v === '0' && $k === 'year') delete_post_meta($id, $key);
		else update_post_meta($id, $key, $v);
	}
	if ($has('designer')) {
		$name = $text('designer');
		if ($name === '') {
			wp_set_object_terms($id, [], 'kus_designer');
		} else {
			$t = get_term_by('name', $name, 'kus_designer');
			if (!$t && !current_user_can('edit_product_terms')) return new WP_Error('kus_terms', 'Droits insuffisants pour ajouter un designer', ['status' => 403]);
			wp_set_object_terms($id, [$t ? (int) $t->term_id : kus_designer_term($name)], 'kus_designer');
		}
	}
	if ($has('colors') && is_array($d['colors'])) {
		wp_set_object_terms($id, array_values(array_intersect(array_map('strval', $d['colors']), array_keys(kus_colors()))), 'kus_couleur');
	}
	kus_data_bump();
	clean_post_cache($id);
	$p = wc_get_product($id);
	return ['product' => kus_product_item($p, true), 'url' => kus_product_link($id)];
}
