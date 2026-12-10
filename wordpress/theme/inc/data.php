<?php
/**
 * Données du site : produits WooCommerce et designers, sous la même forme que
 * catalogue.js (window.KUS_CATALOGUE) et designers.js (window.KUS_DESIGNERS).
 *
 * Servies comme un fichier JavaScript : /?kus-data=<version>. La version change à chaque
 * modification d'un produit ou d'un designer, ce qui permet un cache long côté navigateur.
 */
defined('ABSPATH') || exit;

function kus_data_version(): int {
	return (int) get_option('kus_data_version', 1);
}

function kus_data_bump(): void {
	update_option('kus_data_version', kus_data_version() + 1, true);
}

// Toute modification qui change ce que voit le site
foreach ([
	'save_post_product', 'trashed_post', 'untrashed_post', 'deleted_post',
	'woocommerce_update_product', 'woocommerce_product_set_stock', 'woocommerce_product_set_stock_status',
	'created_kus_designer', 'edited_kus_designer', 'delete_kus_designer',
	'edited_product_cat', 'set_object_terms', 'edit_attachment',
] as $kus_hook) {
	add_action($kus_hook, 'kus_data_bump_once');
}
function kus_data_bump_once(): void {
	static $done = false;
	if ($done) return;
	$done = true;
	kus_data_bump();
}

/** Texte brut d'une description (paragraphes séparés par une ligne vide, comme dans catalogue.js). */
function kus_plain(string $html): string {
	$html = preg_replace('~</p>\s*~i', "\n\n", $html);
	$html = preg_replace('~<br\s*/?>~i', "\n", $html);
	$text = html_entity_decode(wp_strip_all_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8');
	return trim(preg_replace("~\n{3,}~", "\n\n", str_replace("\r", '', $text)));
}

function kus_build_catalogue(): array {
	if (!function_exists('wc_get_product')) return [];
	$ids = get_posts([
		'post_type' => 'product', 'post_status' => 'publish', 'numberposts' => -1, 'fields' => 'ids',
		'orderby' => ['menu_order' => 'ASC', 'date' => 'DESC'], 'suppress_filters' => false,
	]);
	$out = [];
	foreach ($ids as $id) {
		$p = wc_get_product($id);
		if (!$p || $p->get_catalog_visibility() === 'hidden') continue;
		$out[] = kus_product_item($p);
	}
	return $out;
}

/**
 * Un produit sous la forme de catalogue.js.
 * $edit : champs en plus pour l'édition sur le site (identifiants des photos, statut, prix saisi…).
 */
function kus_product_item(WC_Product $p, bool $edit = false): array {
	$id = $p->get_id();
	$cats = kus_categories();
	$colors = kus_colors();

	$cat = 'objets';
	foreach (wp_get_post_terms($id, 'product_cat', ['fields' => 'slugs']) as $slug) {
		if (isset($cats[$slug])) { $cat = $slug; break; }
	}
	$designer = wp_get_post_terms($id, 'kus_designer', ['fields' => 'names']);
	$cols = array_values(array_filter(
		wp_get_post_terms($id, 'kus_couleur', ['fields' => 'slugs']),
		fn($c) => isset($colors[$c])
	));

	$img_ids = array_values(array_filter(array_merge([(int) $p->get_image_id()], array_map('intval', $p->get_gallery_image_ids()))));
	$imgs = [];
	$sm = [];   // versions légères (cartes, vignettes)
	$kept = [];
	$w = $h = null;
	foreach ($img_ids as $aid) {
		$src = wp_get_attachment_image_src($aid, 'large');
		if (!$src) continue;
		$imgs[] = $src[0];
		$sm[] = wp_get_attachment_image_url($aid, 'medium_large') ?: $src[0];
		$kept[] = $aid;
		if ($w === null) { $w = (int) $src[1]; $h = (int) $src[2]; }
	}

	$price = (float) $p->get_price();
	$year = get_post_meta($id, '_kus_year', true);
	$item = [
		'id'       => $p->get_slug() ?: 'produit-' . $id,
		'wc'       => $id,
		'url'      => get_permalink($id),
		'name'     => html_entity_decode($p->get_name(), ENT_QUOTES, 'UTF-8'),
		'sku'      => $p->get_sku() ?: (string) get_post_meta($id, '_kus_sku', true),
		'price'    => $price,
		'avail'    => $p->is_in_stock() && $p->is_purchasable() && $price > 0,
		'stock'    => $p->managing_stock() ? max(0, (int) $p->get_stock_quantity()) : 1,
		'cat'      => $cat,
		'type'     => (string) get_post_meta($id, '_kus_type', true),
		'year'     => $year !== '' ? (int) $year : null,
		'designer' => $designer[0] ?? null,
		'movement' => get_post_meta($id, '_kus_movement', true) ?: null,
		'colors'   => $cols,
		'material' => get_post_meta($id, '_kus_material', true) ?: null,
		'dims'     => get_post_meta($id, '_kus_dims', true) ?: null,
		'isNew'    => (bool) get_post_meta($id, '_kus_new', true),
		'cut'      => (bool) get_post_meta($id, '_kus_cut', true),
		'desc'     => kus_plain($p->get_description()),
		'imgs'     => $imgs,
		'sm'       => $sm,
		'w'        => $w,
		'h'        => $h,
	];
	if ($edit) {
		$item['imgIds'] = $kept;
		$item['status'] = get_post_status($id);
		$item['stockQty'] = $p->managing_stock() ? (int) $p->get_stock_quantity() : ($p->is_in_stock() ? 1 : 0);
		$item['regular'] = $p->get_regular_price();
		$item['admin'] = get_edit_post_link($id, 'raw');
	}
	return $item;
}

function kus_build_designers(): array {
	$terms = get_terms(['taxonomy' => 'kus_designer', 'hide_empty' => false, 'orderby' => 'name']);
	if (is_wp_error($terms)) return [];
	$out = [];
	foreach ($terms as $t) {
		$m = fn($k) => get_term_meta($t->term_id, $k, true);
		$img = (int) $m('_kus_portrait');
		$wiki = (string) $m('_kus_wiki');
		$bio = array_values(array_filter(array_map('trim', preg_split("~\n\s*\n~", kus_plain($t->description)))));
		$out[] = [
			'id'     => $t->slug,
			'name'   => html_entity_decode($t->name, ENT_QUOTES, 'UTF-8'),
			'born'   => $m('_kus_born') !== '' ? (int) $m('_kus_born') : null,
			'died'   => $m('_kus_died') !== '' ? (int) $m('_kus_died') : null,
			'desc'   => (string) $m('_kus_desc'),
			'n'      => (int) $t->count,
			'wiki'   => $wiki ? ['url' => $wiki, 'lang' => preg_match('~^https?://([a-z]{2})\.wikipedia~', $wiki, $mm) ? $mm[1] : 'fr'] : null,
			'bio'    => $bio,
			'img'    => $img ? (wp_get_attachment_image_url($img, 'medium_large') ?: null) : null,
			'credit' => (string) $m('_kus_credit'),
		];
	}
	return $out;
}

/** Les deux listes, mises en cache jusqu'à la prochaine modification. */
function kus_data(): array {
	$v = kus_data_version();
	$cached = get_transient('kus_data');
	if (is_array($cached) && ($cached['v'] ?? 0) === $v) return $cached;
	$data = ['v' => $v, 'catalogue' => kus_build_catalogue(), 'designers' => kus_build_designers()];
	set_transient('kus_data', $data, WEEK_IN_SECONDS);
	return $data;
}

function kus_data_url(): string {
	return add_query_arg('kus-data', kus_data_version(), home_url('/'));
}

/* Le fichier JavaScript des données */
add_action('template_redirect', function () {
	if (!isset($_GET['kus-data'])) return;
	$d = kus_data();
	$flags = JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG;
	header('Content-Type: application/javascript; charset=utf-8');
	header('Cache-Control: public, max-age=31536000, immutable');
	echo 'window.KUS_CATALOGUE=' . wp_json_encode($d['catalogue'], $flags) . ";\n";
	echo 'window.KUS_DESIGNERS=' . wp_json_encode($d['designers'], $flags) . ";\n";
	exit;
}, 0);
