<?php
/**
 * Affichage : les pages du design sont les fichiers HTML de site/, adaptés à WordPress
 * (chemins des fichiers, liens entre pages, données WooCommerce, en-tête/pied WordPress).
 * Les autres pages (blog, panier, paiement, compte) reprennent l'en-tête et le pied du site
 * autour du contenu WordPress (« shell »).
 */
defined('ABSPATH') || exit;

function kus_site_url(): string {
	return trailingslashit(KUS_URI) . 'site/';
}

/** Ajoute « ?x=… » ou « #… » à une adresse qui a peut-être déjà des paramètres. */
function kus_join(string $url, string $suffix): string {
	if ($suffix !== '' && $suffix[0] === '?' && str_contains($url, '?')) $suffix = '&' . substr($suffix, 1);
	return $url . $suffix;
}

/** Réglages lus par le JavaScript du site (catalogue-ui.js, produit.js, main.js…). */
function kus_config_script(array $route): string {
	$L = kus_links();
	$cfg = [
		'KUS_WP'    => true,
		'KUS_BASE'  => kus_site_url(),
		'KUS_LINKS' => ['home' => $L['home'], 'cat' => $L['cat'], 'designer' => $L['designer'], 'product' => $L['product']],
		'KUS_ROUTE' => (object) $route,
		'KUS_FORM'  => esc_url_raw(rest_url('kus/v1/form')),
		'KUS_WC'    => [
			'action' => home_url('/'),
			'done'   => function_exists('is_order_received_page') && is_order_received_page(),
		],
	];
	$js = '';
	foreach ($cfg as $k => $v) $js .= 'window.' . $k . '=' . wp_json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG) . ";\n";
	return "<script>\n" . $js . "</script>\n";
}

/** Adapte un fichier HTML du site à WordPress. */
function kus_transform(string $html, array $route = []): string {
	$base = kus_site_url();
	$L = kus_links();

	// Données : catalogue.js -> produits WooCommerce ; designers.js -> déjà inclus dans le même fichier
	$html = preg_replace('~<script src="catalogue\.js[^"]*"></script>~', '<script src="' . esc_url(kus_data_url()) . '"></script>', $html);
	$html = preg_replace('~<script src="designers\.js[^"]*"></script>\s*~', '', $html);

	// Fichiers du site (CSS, JS, images, 3D) -> dossier du thème
	$html = preg_replace_callback(
		'~\b(src|href|data-src)="(?!https?:|//|#|mailto:|tel:|data:|/)([^"]+?\.(?:css|js|svg|webp|png|jpe?g|gif|ico|glb|hdr|fbx|woff2)(?:\?[^"]*)?)"~i',
		fn($m) => $m[1] . '="' . $base . $m[2] . '"',
		$html
	);
	$html = preg_replace('~url\((["\']?)assets/~', 'url($1' . $base . 'assets/', $html);
	// importmap : three.js hébergé dans le thème
	$html = str_replace('"./assets/vendor/', '"' . $base . 'assets/vendor/', $html);

	// Liens entre pages
	$html = preg_replace_callback('~href="(index|categorie|designer|produit)\.html([?#][^"]*)?"~', function ($m) use ($L) {
		$suffix = $m[2] ?? '';
		$url = match ($m[1]) {
			'index'     => $L['home'] . $suffix,
			'categorie' => kus_join($L['cat'], $suffix),
			'designer'  => kus_join($L['designer'], $suffix),
			'produit'   => kus_join($L['cat'], '?c=tout'),
		};
		return 'href="' . esc_attr($url) . '"';
	}, $html);
	$html = str_replace('<a href="#">Blog</a>', '<a href="' . esc_attr($L['blog']) . '">Blog</a>', $html);

	// Pied de page : liens vers les pages légales publiées
	$legal = kus_legal_links();
	if ($legal) {
		$items = '';
		foreach ($legal as [$url, $label]) $items .= '<li><a href="' . esc_url($url) . '">' . esc_html($label) . '</a></li>';
		$html = str_replace('<p>© kus.design</p>', '<p>© kus.design</p>' . "\n" . '<ul class="footer-legal">' . $items . '</ul>', $html);
	}

	// Réglages + en-tête WordPress (barre d'administration, SEO…) avant </head> ; pied avant </body>
	ob_start();
	wp_head();
	$head = ob_get_clean();
	ob_start();
	wp_footer();
	$foot = ob_get_clean();
	$html = preg_replace('~<title>.*?</title>\s*~s', '', $html);
	$html = str_replace('</head>', kus_config_script($route) . $head . "</head>", $html);
	$html = str_replace('</body>', $foot . "</body>", $html);
	return $html;
}

/** Pages légales publiées (mentions légales, confidentialité, CGV), dans cet ordre. */
function kus_legal_links(): array {
	$out = [];
	$ids = [
		'Mentions légales' => ($p = get_page_by_path('mentions-legales')) ? $p->ID : 0,
		'Confidentialité'  => (int) get_option('wp_page_for_privacy_policy'),
		'CGV'              => function_exists('wc_terms_and_conditions_page_id') ? (int) wc_terms_and_conditions_page_id() : 0,
	];
	foreach ($ids as $label => $id) {
		if ($id && get_post_status($id) === 'publish') $out[] = [get_permalink($id), $label];
	}
	return $out;
}

function kus_read(string $file): string {
	$html = file_get_contents(KUS_DIR . '/site/' . $file);
	return $html === false ? '' : $html;
}

/** Affiche une page du design. */
function kus_render(string $file, array $route = []): void {
	$html = kus_transform(kus_read($file), $route);
	// éditeur sur le site (comptes autorisés seulement), après tous les scripts du site
	[$head, $foot] = kus_editor_assets($file);
	if ($head) $html = preg_replace('~</head>~', $head . '</head>', $html, 1);
	if ($foot) $html = preg_replace('~</body>(?![\s\S]*</body>)~', $foot . '</body>', $html, 1);
	echo $html; // phpcs:ignore WordPress.Security.EscapeOutput -- fichier du thème
}

/**
 * Affiche un contenu WordPress dans l'en-tête et le pied du site.
 * $inner : HTML de la zone principale.
 */
function kus_shell(string $inner): void {
	$html = kus_read('categorie.html');
	// zone principale remplacée
	$html = preg_replace('~<main>.*</main>~s', '<main class="kus-shell">' . $inner . '</main>', $html, 1);
	// styles et scripts propres aux catégories retirés (en-tête et pied : styles.css + produit.css ; contenu : shell.css)
	$html = preg_replace('~<link rel="stylesheet" href="categorie\.css[^"]*">\s*~', '', $html);
	$html = preg_replace('~<script src="(catalogue|catalogue-ui|categorie)\.js[^"]*"></script>\s*~', '', $html);
	$html = str_replace('<li class="has-sub is-current">', '<li class="has-sub">', $html);
	$classes = implode(' ', array_map('esc_attr', get_body_class('page-shell')));
	$html = preg_replace('~<body[^>]*>~', '<body class="' . $classes . '">', $html, 1);
	echo kus_transform($html); // phpcs:ignore WordPress.Security.EscapeOutput
}

/** Capture la sortie d'une fonction (boucle WordPress) pour kus_shell(). */
function kus_capture(callable $fn): string {
	ob_start();
	$fn();
	return (string) ob_get_clean();
}

/* <title> : géré par WordPress (title-tag) ; « — KUS » comme sur le site statique */
add_filter('document_title_separator', fn() => '—');
add_filter('document_title_parts', function ($parts) {
	if (is_front_page()) return ['title' => 'KUS — Mobilier design vintage restauré'];
	unset($parts['tagline']);
	$parts['site'] = 'KUS';
	return $parts;
});
add_filter('get_the_archive_title_prefix', '__return_empty_string');
