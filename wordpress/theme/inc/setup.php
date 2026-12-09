<?php
/**
 * Réglages du thème : supports, pages du site, redirections vers les pages du design.
 */
defined('ABSPATH') || exit;

/** Catégories du site (slug => libellé) — les mêmes que dans catalogue-ui.js. */
function kus_categories(): array {
	return [
		'assises'    => 'Assises',
		'rangements' => 'Rangements',
		'luminaires' => 'Luminaires',
		'objets'     => 'Objets',
		'textiles'   => 'Textiles',
		'art'        => 'Art & Artisanat',
	];
}

/** Couleurs (slug => libellé) — les mêmes que COLORS dans catalogue-ui.js. */
function kus_colors(): array {
	return [
		'blanc-casse' => 'Blanc cassé', 'noir' => 'Noir', 'gris' => 'Gris', 'brun' => 'Brun',
		'teck' => 'Teck', 'bois-clair' => 'Bois clair', 'chrome' => 'Chrome', 'dore' => 'Doré',
		'bordeaux' => 'Rouge', 'terracotta' => 'Terracotta', 'jaune' => 'Jaune', 'vert' => 'Vert',
		'bleu' => 'Bleu', 'rose' => 'Rose',
	];
}

add_action('after_setup_theme', function () {
	add_theme_support('title-tag');
	add_theme_support('post-thumbnails');
	add_theme_support('html5', ['search-form', 'gallery', 'caption', 'style', 'script']);
	add_theme_support('woocommerce');
});

/* ---------- Pages du site ---------- */

/** Pages créées à l'activation : clé => [slug, titre]. */
function kus_pages(): array {
	return [
		'home'      => ['accueil', 'Accueil'],
		'cat'       => ['categorie', 'Catégories'],
		'designers' => ['designers', 'Designers'],
		'blog'      => ['blog', 'Blog'],
	];
}

function kus_page_id(string $key): int {
	$id = (int) get_option('kus_page_' . $key);
	if ($id && get_post_status($id)) return $id;
	$def = kus_pages()[$key] ?? null;
	$page = $def ? get_page_by_path($def[0]) : null;
	return $page ? (int) $page->ID : 0;
}

function kus_install_pages(): void {
	foreach (kus_pages() as $key => [$slug, $title]) {
		if (kus_page_id($key)) continue;
		$id = wp_insert_post(['post_type' => 'page', 'post_status' => 'publish', 'post_name' => $slug, 'post_title' => $title]);
		if (!is_wp_error($id)) update_option('kus_page_' . $key, $id);
	}
	update_option('show_on_front', 'page');
	update_option('page_on_front', kus_page_id('home'));
	update_option('page_for_posts', kus_page_id('blog'));
	if (!get_option('permalink_structure')) update_option('permalink_structure', '/%postname%/');
	flush_rewrite_rules();
}
add_action('after_switch_theme', 'kus_install_pages');

/** Liens utilisés par le HTML et le JavaScript du design. */
function kus_links(): array {
	$cat = kus_page_id('cat');
	$des = kus_page_id('designers');
	$blog = kus_page_id('blog');
	return [
		'home'     => home_url('/'),
		'cat'      => $cat ? get_permalink($cat) : home_url('/categorie/'),
		'designer' => $des ? get_permalink($des) : home_url('/designers/'),
		'blog'     => $blog ? get_permalink($blog) : home_url('/blog/'),
		'product'  => home_url('/'),
	];
}

/** Pages servies par les fichiers HTML du design (styles WordPress/WooCommerce retirés). */
function kus_is_design_page(): bool {
	if (is_front_page()) return true;
	if (is_page() && in_array((int) get_queried_object_id(), [kus_page_id('cat'), kus_page_id('designers')], true)) return true;
	return function_exists('is_product') && is_product();
}

/* ---------- Gabarits : pages du design choisies par identifiant (le slug peut changer) ---------- */
add_filter('template_include', function ($template) {
	if (!is_page()) return $template;
	$id = (int) get_queried_object_id();
	if ($id === kus_page_id('cat')) return KUS_DIR . '/page-categorie.php';
	if ($id === kus_page_id('designers')) return KUS_DIR . '/page-designers.php';
	return $template;
});

/* ---------- Redirections : archives WooCommerce -> pages du design ---------- */
add_action('template_redirect', function () {
	$L = kus_links();
	if (function_exists('is_product_category') && is_product_category()) {
		$slug = get_queried_object()->slug ?? '';
		wp_safe_redirect(add_query_arg('c', array_key_exists($slug, kus_categories()) ? $slug : 'tout', $L['cat']), 301);
		exit;
	}
	if (function_exists('is_shop') && is_shop()) {
		wp_safe_redirect(add_query_arg('c', 'tout', $L['cat']), 301);
		exit;
	}
	if (is_tax('kus_designer')) {
		wp_safe_redirect(add_query_arg('d', get_queried_object()->slug, $L['designer']), 301);
		exit;
	}
});

/* ---------- Pages du design : uniquement les fichiers du site (pas de CSS WordPress) ---------- */
add_action('wp_enqueue_scripts', function () {
	if (!kus_is_design_page()) {
		wp_enqueue_style('kus-shell', KUS_URI . '/shell.css', [], KUS_VERSION);
		return;
	}
	global $wp_styles, $wp_scripts;
	foreach ((array) $wp_styles->queue as $h) if (!in_array($h, ['admin-bar', 'dashicons'], true)) wp_dequeue_style($h);
	foreach ((array) $wp_scripts->queue as $h) if ($h !== 'admin-bar') wp_dequeue_script($h);
}, 100);

add_action('wp', function () {
	if (!kus_is_design_page()) return;
	remove_action('wp_enqueue_scripts', 'wp_enqueue_global_styles');
	remove_action('wp_footer', 'wp_enqueue_global_styles', 1);
	remove_action('wp_head', 'print_emoji_detection_script', 7);
	remove_action('wp_print_styles', 'print_emoji_styles');
	remove_action('wp_head', 'wp_enqueue_classic_theme_styles');
	remove_action('wp_footer', 'wp_enqueue_stored_styles', 1);
});

/** Numéro de version d'un fichier du site (pour le cache), d'après sa date de modification. */
function kus_asset_version(string $file): string {
	$path = KUS_DIR . '/site/' . $file;
	return file_exists($path) ? (string) filemtime($path) : KUS_VERSION;
}

/* ---------- Produits : éditeur classique (encadrés WooCommerce et « Fiche KUS ») ---------- */
add_filter('use_block_editor_for_post_type', fn($use, $type) => $type === 'product' ? false : $use, 10, 2);
