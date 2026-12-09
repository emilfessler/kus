<?php
/**
 * Import du catalogue actuel (285 pièces, designers) dans WooCommerce — une seule fois, à la mise en ligne.
 * Produits > Importer KUS. Traité par petits lots (photos téléchargées depuis le site statique),
 * pour rester sous les limites de temps de l'hébergement. Relançable : rien n'est créé en double.
 */
defined('ABSPATH') || exit;

const KUS_IMPORT_BATCH = ['designers' => 10, 'products' => 2];

add_action('admin_menu', function () {
	add_submenu_page('edit.php?post_type=product', 'Importer KUS', 'Importer KUS', 'manage_woocommerce', 'kus-import', 'kus_import_page');
});

function kus_import_file(string $name): array {
	$path = KUS_DIR . '/import/' . $name . '.json';
	if (!file_exists($path)) return [];
	$data = json_decode((string) file_get_contents($path), true);
	return is_array($data) ? $data : [];
}

function kus_import_page(): void {
	$n_p = count(kus_import_file('catalogue'));
	$n_d = count(kus_import_file('designers'));
	$nonce = wp_create_nonce('kus_import');
	?>
	<div class="wrap">
		<h1>Importer le catalogue KUS</h1>
		<p><?php echo esc_html("$n_p produits et $n_d designers, avec leurs photos. Compter environ 20 à 40 minutes ; garder cette page ouverte."); ?></p>
		<p>Les réglages de la boutique sont aussi mis en place : francs suisses (CHF), Suisse, pièces uniques suivies en stock.
			Relançable sans créer de doublons (les fiches existantes sont mises à jour, les photos déjà importées sont réutilisées).</p>
		<p><label><input type="checkbox" id="kus-keep"> Ne pas écraser les produits déjà modifiés dans WordPress (seulement ajouter les manquants)</label></p>
		<p><button class="button button-primary" id="kus-go">Lancer l’import</button></p>
		<progress id="kus-bar" value="0" max="<?php echo (int) ($n_p + $n_d + 1); ?>" style="width:100%;max-width:600px" hidden></progress>
		<pre id="kus-log" style="max-height:420px;overflow:auto;background:#fff;padding:12px;border:1px solid #ccd0d4" hidden></pre>
	</div>
	<script>
	(() => {
		const go = document.getElementById('kus-go'), bar = document.getElementById('kus-bar'), log = document.getElementById('kus-log');
		const say = t => { log.hidden = false; log.textContent += t + '\n'; log.scrollTop = log.scrollHeight; };
		const call = async (step, offset) => {
			const body = new URLSearchParams({ action: 'kus_import', _ajax_nonce: <?php echo wp_json_encode($nonce); ?>, step, offset, keep: document.getElementById('kus-keep').checked ? 1 : 0 });
			for (let attempt = 0; attempt < 3; attempt++) {
				try {
					const r = await fetch(ajaxurl, { method: 'POST', body, credentials: 'same-origin' });
					const j = await r.json();
					if (j.success) return j.data;
					say('Erreur : ' + JSON.stringify(j.data));
				} catch (e) { say('Erreur réseau, nouvel essai… (' + e.message + ')'); }
				await new Promise(r => setTimeout(r, 3000));
			}
			throw new Error('arrêt');
		};
		go.addEventListener('click', async () => {
			go.disabled = true; bar.hidden = false; bar.value = 0;
			try {
				for (const step of ['setup', 'designers', 'products']) {
					let offset = 0;
					while (true) {
						const d = await call(step, offset);
						(d.log || []).forEach(say);
						bar.value += d.done;
						if (d.next === null) break;
						offset = d.next;
					}
				}
				say('Terminé.');
			} catch (e) { say('Import interrompu. Relancer : il reprendra sans doublons.'); }
			go.disabled = false;
		});
	})();
	</script>
	<?php
}

add_action('wp_ajax_kus_import', function () {
	check_ajax_referer('kus_import');
	if (!current_user_can('manage_woocommerce')) wp_send_json_error('Droits insuffisants');
	if (!function_exists('wc_get_product')) wp_send_json_error('WooCommerce doit être installé et activé.');
	@set_time_limit(300);
	wp_raise_memory_limit('admin');
	require_once ABSPATH . 'wp-admin/includes/media.php';
	require_once ABSPATH . 'wp-admin/includes/file.php';
	require_once ABSPATH . 'wp-admin/includes/image.php';

	$step = sanitize_key($_POST['step'] ?? '');
	$offset = absint($_POST['offset'] ?? 0);
	$keep = !empty($_POST['keep']);
	$log = [];

	if ($step === 'setup') {
		kus_import_setup();
		wp_send_json_success(['done' => 1, 'next' => null, 'log' => ['Réglages de la boutique : CHF, Suisse, catégories et couleurs.']]);
	}

	$list = kus_import_file($step === 'designers' ? 'designers' : 'catalogue');
	$size = KUS_IMPORT_BATCH[$step] ?? 2;
	$slice = array_slice($list, $offset, $size);
	foreach ($slice as $i => $item) {
		try {
			$log[] = $step === 'designers' ? kus_import_designer($item) : kus_import_product($item, $offset + $i, $keep);
		} catch (Throwable $e) {
			$log[] = '✗ ' . ($item['name'] ?? '?') . ' : ' . $e->getMessage();
		}
	}
	$next = $offset + $size < count($list) ? $offset + $size : null;
	if ($next === null) kus_data_bump();
	wp_send_json_success(['done' => count($slice), 'next' => $next, 'log' => $log]);
});

/** Réglages WooCommerce pour une boutique suisse de pièces uniques. */
function kus_import_setup(): void {
	kus_seed_terms();
	update_option('woocommerce_currency', 'CHF');
	update_option('woocommerce_currency_pos', 'left_space');
	update_option('woocommerce_price_thousand_sep', '’');
	update_option('woocommerce_price_decimal_sep', '.');
	update_option('woocommerce_price_num_decimals', '2');
	update_option('woocommerce_default_country', 'CH:VD');
	update_option('woocommerce_store_city', 'Morges');
	update_option('woocommerce_allowed_countries', 'specific');
	update_option('woocommerce_specific_allowed_countries', ['CH', 'LI']);
	update_option('woocommerce_ship_to_countries', '');
	update_option('woocommerce_default_customer_address', 'base');
	update_option('woocommerce_manage_stock', 'yes');
	update_option('woocommerce_notify_no_stock_amount', '0');
	update_option('woocommerce_hold_stock_minutes', '30');
	update_option('woocommerce_weight_unit', 'kg');
	update_option('woocommerce_dimension_unit', 'cm');
}

/** Pièce jointe déjà importée depuis cette adresse, sinon téléchargée. */
function kus_import_image(string $url, int $parent = 0, string $alt = ''): int {
	$found = get_posts(['post_type' => 'attachment', 'post_status' => 'inherit', 'numberposts' => 1, 'fields' => 'ids',
		'meta_key' => '_kus_source', 'meta_value' => $url]);
	if ($found) return (int) $found[0];
	$tmp = download_url($url, 60);
	if (is_wp_error($tmp)) throw new RuntimeException('photo ' . basename($url) . ' : ' . $tmp->get_error_message());
	$id = media_handle_sideload(['name' => basename(wp_parse_url($url, PHP_URL_PATH)), 'tmp_name' => $tmp], $parent, $alt);
	if (is_wp_error($id)) {
		@unlink($tmp);
		throw new RuntimeException('photo ' . basename($url) . ' : ' . $id->get_error_message());
	}
	update_post_meta($id, '_kus_source', $url);
	if ($alt) update_post_meta($id, '_wp_attachment_image_alt', $alt);
	return (int) $id;
}

function kus_import_designer(array $d): string {
	$term = get_term_by('slug', $d['id'], 'kus_designer');
	$bio = implode("\n\n", $d['bio'] ?? []);
	if ($term) {
		wp_update_term($term->term_id, 'kus_designer', ['name' => $d['name'], 'description' => $bio]);
		$tid = $term->term_id;
	} else {
		$r = wp_insert_term($d['name'], 'kus_designer', ['slug' => $d['id'], 'description' => $bio]);
		if (is_wp_error($r)) throw new RuntimeException($r->get_error_message());
		$tid = $r['term_id'];
	}
	$meta = ['_kus_born' => $d['born'] ?? '', '_kus_died' => $d['died'] ?? '', '_kus_desc' => $d['desc'] ?? '',
		'_kus_credit' => $d['credit'] ?? '', '_kus_wiki' => $d['wiki']['url'] ?? ''];
	foreach ($meta as $k => $v) {
		if ($v === '' || $v === null) delete_term_meta($tid, $k);
		else update_term_meta($tid, $k, $v);
	}
	if (!empty($d['img'])) update_term_meta($tid, '_kus_portrait', kus_import_image($d['img'], 0, $d['name']));
	return '✓ designer ' . $d['name'];
}

function kus_import_product(array $p, int $order, bool $keep): string {
	$existing = get_page_by_path($p['id'], OBJECT, 'product');
	if ($existing && $keep) return '· ' . $p['name'] . ' (déjà là, gardé tel quel)';
	$product = $existing ? wc_get_product($existing->ID) : new WC_Product_Simple();
	if (!$product) throw new RuntimeException('fiche illisible');

	$product->set_name($p['name']);
	$product->set_slug($p['id']);
	$product->set_status('publish');
	$product->set_catalog_visibility('visible');
	$product->set_menu_order($order);
	$product->set_description(trim($p['desc'] ?? ''));
	$product->set_sold_individually(true);
	$product->set_manage_stock(true);
	$avail = !empty($p['avail']) && (float) $p['price'] > 0;
	$product->set_stock_quantity($avail ? 1 : 0);
	$product->set_stock_status($avail ? 'instock' : 'outofstock');
	$product->set_regular_price((float) $p['price'] > 0 ? wc_format_decimal($p['price']) : '');
	$cat = get_term_by('slug', $p['cat'], 'product_cat');
	if ($cat) $product->set_category_ids([$cat->term_id]);

	$note = '';
	try {
		if ($p['sku'] !== '' && $product->get_sku() !== $p['sku']) $product->set_sku($p['sku']);
	} catch (WC_Data_Exception $e) {
		$note = ' (SKU ' . $p['sku'] . ' déjà utilisé : gardé dans la fiche KUS)';
	}
	$id = $product->save();
	update_post_meta($id, '_kus_sku', $p['sku']);

	// Photos : la 1re = image principale, les suivantes = galerie
	$imgs = [];
	foreach ($p['imgs'] as $n => $url) $imgs[] = kus_import_image($url, $id, $p['name'] . (count($p['imgs']) > 1 ? ' — photo ' . ($n + 1) : ''));
	if ($imgs) {
		$product = wc_get_product($id);
		$product->set_image_id(array_shift($imgs));
		$product->set_gallery_image_ids($imgs);
		$product->save();
	}

	$meta = ['_kus_type' => $p['type'] ?? '', '_kus_year' => $p['year'] ?? '', '_kus_movement' => $p['movement'] ?? '',
		'_kus_material' => $p['material'] ?? '', '_kus_dims' => $p['dims'] ?? '',
		'_kus_new' => !empty($p['isNew']) ? '1' : '', '_kus_cut' => !empty($p['cut']) ? '1' : '',
		'_kus_source_url' => $p['src'] ?? ''];
	foreach ($meta as $k => $v) {
		if ($v === '' || $v === null) delete_post_meta($id, $k);
		else update_post_meta($id, $k, (string) $v);
	}
	wp_set_object_terms($id, !empty($p['designer']) ? [kus_designer_term($p['designer'])] : [], 'kus_designer');
	wp_set_object_terms($id, array_values($p['colors'] ?? []), 'kus_couleur');

	return ($existing ? '↻ ' : '✓ ') . $p['name'] . $note;
}

/** Identifiant du designer (créé s'il n'existe pas encore, ex. maisons d'édition sans fiche). */
function kus_designer_term(string $name): int {
	$t = get_term_by('name', $name, 'kus_designer');
	if ($t) return (int) $t->term_id;
	$r = wp_insert_term($name, 'kus_designer');
	if (is_wp_error($r)) {
		$existing = $r->get_error_data('term_exists');
		if ($existing) return (int) $existing;
		throw new RuntimeException($r->get_error_message());
	}
	return (int) $r['term_id'];
}
