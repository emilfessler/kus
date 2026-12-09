<?php
/**
 * Champs éditables par la cliente :
 * - produits : encadré « Fiche KUS » (type, année, mouvement, matière, dimensions, nouvelle entrée, photo détourée) ;
 * - taxonomies « Designers » (dates, description, biographie, portrait, crédit, Wikipédia) et « Couleurs ».
 * Le reste (nom, description, prix, stock, photos, catégorie) : champs WooCommerce habituels.
 */
defined('ABSPATH') || exit;

/** Champs de la fiche produit : clé de méta => [libellé, type]. */
function kus_product_fields(): array {
	return [
		'_kus_type'     => ['Type de pièce', 'text'],
		'_kus_year'     => ['Année', 'number'],
		'_kus_movement' => ['Mouvement', 'text'],
		'_kus_material' => ['Matière', 'text'],
		'_kus_dims'     => ['Dimensions', 'textarea'],
		'_kus_new'      => ['Nouvelle entrée (affichée sur l’accueil)', 'checkbox'],
		'_kus_cut'      => ['Photo principale détourée (fond transparent)', 'checkbox'],
	];
}

/* ---------- Taxonomies ---------- */
add_action('init', function () {
	register_taxonomy('kus_designer', 'product', [
		'labels' => [
			'name' => 'Designers', 'singular_name' => 'Designer', 'menu_name' => 'Designers',
			'all_items' => 'Tous les designers', 'edit_item' => 'Modifier le designer', 'add_new_item' => 'Ajouter un designer',
			'new_item_name' => 'Nom du designer', 'search_items' => 'Rechercher un designer', 'not_found' => 'Aucun designer',
			'parent_item' => 'Parent', 'parent_item_colon' => 'Parent :',
		],
		'hierarchical' => true,          // liste à cocher dans la fiche produit (évite les fautes de frappe)
		'public' => true, 'publicly_queryable' => true, 'show_ui' => true, 'show_admin_column' => true,
		'show_in_rest' => true, 'rewrite' => ['slug' => 'designer-produits'],
		'capabilities' => ['manage_terms' => 'manage_product_terms', 'edit_terms' => 'edit_product_terms', 'delete_terms' => 'delete_product_terms', 'assign_terms' => 'assign_product_terms'],
	]);
	register_taxonomy('kus_couleur', 'product', [
		'labels' => [
			'name' => 'Couleurs', 'singular_name' => 'Couleur', 'menu_name' => 'Couleurs',
			'all_items' => 'Toutes les couleurs', 'edit_item' => 'Modifier la couleur', 'add_new_item' => 'Ajouter une couleur',
		],
		'hierarchical' => true, 'public' => false, 'show_ui' => true, 'show_admin_column' => false,
		'show_in_rest' => true, 'rewrite' => false,
		// les couleurs sont fixes (pastilles du site) : pas d'ajout depuis la fiche produit
		'capabilities' => ['manage_terms' => 'manage_options', 'edit_terms' => 'manage_options', 'delete_terms' => 'manage_options', 'assign_terms' => 'assign_product_terms'],
	]);
});

/** Crée les catégories et couleurs du site si elles manquent. */
function kus_seed_terms(): void {
	if (taxonomy_exists('product_cat')) {
		foreach (kus_categories() as $slug => $name) {
			if (!term_exists($slug, 'product_cat')) wp_insert_term($name, 'product_cat', ['slug' => $slug]);
		}
	}
	foreach (kus_colors() as $slug => $name) {
		if (!term_exists($slug, 'kus_couleur')) wp_insert_term($name, 'kus_couleur', ['slug' => $slug]);
	}
}
add_action('after_switch_theme', 'kus_seed_terms', 20);

/* ---------- Fiche produit : encadré « Fiche KUS » ---------- */
add_action('add_meta_boxes_product', function () {
	add_meta_box('kus-fiche', 'Fiche KUS', 'kus_product_box', 'product', 'normal', 'high');
});

/** Valeurs déjà utilisées (suggestions dans les champs texte). */
function kus_meta_values(string $key): array {
	global $wpdb;
	return $wpdb->get_col($wpdb->prepare(
		"SELECT DISTINCT meta_value FROM {$wpdb->postmeta} WHERE meta_key = %s AND meta_value <> '' ORDER BY meta_value LIMIT 200",
		$key
	));
}

function kus_product_box(WP_Post $post): void {
	wp_nonce_field('kus_product_save', 'kus_product_nonce');
	echo '<table class="form-table" role="presentation"><tbody>';
	foreach (kus_product_fields() as $key => [$label, $type]) {
		$val = get_post_meta($post->ID, $key, true);
		$id = 'kus' . $key;
		echo '<tr><th scope="row"><label for="' . esc_attr($id) . '">' . esc_html($label) . '</label></th><td>';
		if ($type === 'checkbox') {
			echo '<input type="checkbox" id="' . esc_attr($id) . '" name="' . esc_attr($key) . '" value="1"' . checked($val, '1', false) . '>';
		} elseif ($type === 'textarea') {
			echo '<textarea id="' . esc_attr($id) . '" name="' . esc_attr($key) . '" rows="2" class="large-text">' . esc_textarea($val) . '</textarea>';
		} elseif ($type === 'number') {
			echo '<input type="number" id="' . esc_attr($id) . '" name="' . esc_attr($key) . '" value="' . esc_attr($val) . '" min="1800" max="2100" step="1" class="small-text">';
		} else {
			$list = $id . '-list';
			echo '<input type="text" id="' . esc_attr($id) . '" name="' . esc_attr($key) . '" value="' . esc_attr($val) . '" class="regular-text" list="' . esc_attr($list) . '">';
			echo '<datalist id="' . esc_attr($list) . '">';
			foreach (kus_meta_values($key) as $v) echo '<option value="' . esc_attr($v) . '">';
			echo '</datalist>';
		}
		echo '</td></tr>';
	}
	echo '</tbody></table>';
}

add_action('save_post_product', function (int $post_id) {
	if (!isset($_POST['kus_product_nonce']) || !wp_verify_nonce(sanitize_key($_POST['kus_product_nonce']), 'kus_product_save')) return;
	if (defined('DOING_AUTOSAVE') && DOING_AUTOSAVE) return;
	if (!current_user_can('edit_post', $post_id)) return;
	foreach (kus_product_fields() as $key => [, $type]) {
		$raw = wp_unslash($_POST[$key] ?? '');
		if ($type === 'checkbox') $val = $raw ? '1' : '';
		elseif ($type === 'number') $val = $raw === '' ? '' : (string) absint($raw);
		elseif ($type === 'textarea') $val = sanitize_textarea_field($raw);
		else $val = sanitize_text_field($raw);
		if ($val === '') delete_post_meta($post_id, $key);
		else update_post_meta($post_id, $key, $val);
	}
});

/* ---------- Designers : champs supplémentaires ---------- */

/** Champs d'un designer : clé de méta => [libellé, type, aide]. La biographie = champ « Description » natif. */
function kus_designer_fields(): array {
	return [
		'_kus_born'     => ['Année de naissance', 'number'],
		'_kus_died'     => ['Année de décès', 'number'],
		'_kus_desc'     => ['Présentation courte', 'text'],
		'_kus_portrait' => ['Portrait', 'image'],
		'_kus_credit'   => ['Crédit du portrait', 'textarea'],
		'_kus_wiki'     => ['Lien Wikipédia', 'url'],
	];
}

function kus_designer_input(string $key, string $type, $val): string {
	$name = esc_attr($key);
	switch ($type) {
		case 'number':
			return '<input type="number" name="' . $name . '" id="' . $name . '" value="' . esc_attr($val) . '" min="1700" max="2100" class="small-text">';
		case 'textarea':
			return '<textarea name="' . $name . '" id="' . $name . '" rows="3" class="large-text">' . esc_textarea($val) . '</textarea>';
		case 'url':
			return '<input type="url" name="' . $name . '" id="' . $name . '" value="' . esc_attr($val) . '" class="regular-text">';
		case 'image':
			$img = $val ? wp_get_attachment_image((int) $val, 'thumbnail') : '';
			return '<div class="kus-portrait">'
				. '<input type="hidden" name="' . $name . '" id="' . $name . '" value="' . esc_attr($val) . '">'
				. '<div class="kus-portrait-preview">' . $img . '</div>'
				. '<button type="button" class="button kus-portrait-pick">Choisir une image</button> '
				. '<button type="button" class="button-link kus-portrait-clear"' . ($val ? '' : ' hidden') . '>Retirer</button>'
				. '</div>';
		default:
			return '<input type="text" name="' . $name . '" id="' . $name . '" value="' . esc_attr($val) . '" class="regular-text">';
	}
}

add_action('kus_designer_add_form_fields', function () {
	wp_nonce_field('kus_designer_save', 'kus_designer_nonce');
	foreach (kus_designer_fields() as $key => [$label, $type]) {
		echo '<div class="form-field"><label for="' . esc_attr($key) . '">' . esc_html($label) . '</label>' . kus_designer_input($key, $type, '') . '</div>';
	}
});

add_action('kus_designer_edit_form_fields', function (WP_Term $term) {
	wp_nonce_field('kus_designer_save', 'kus_designer_nonce');
	foreach (kus_designer_fields() as $key => [$label, $type]) {
		$val = get_term_meta($term->term_id, $key, true);
		echo '<tr class="form-field"><th scope="row"><label for="' . esc_attr($key) . '">' . esc_html($label) . '</label></th><td>'
			. kus_designer_input($key, $type, $val) . '</td></tr>';
	}
});

function kus_designer_save(int $term_id): void {
	if (!isset($_POST['kus_designer_nonce']) || !wp_verify_nonce(sanitize_key($_POST['kus_designer_nonce']), 'kus_designer_save')) return;
	if (!current_user_can('edit_product_terms')) return;
	foreach (kus_designer_fields() as $key => [, $type]) {
		$raw = wp_unslash($_POST[$key] ?? '');
		if ($type === 'number' || $type === 'image') $val = $raw === '' ? '' : (string) absint($raw);
		elseif ($type === 'textarea') $val = wp_kses($raw, ['a' => ['href' => [], 'rel' => [], 'target' => []]]);
		elseif ($type === 'url') $val = esc_url_raw($raw);
		else $val = sanitize_text_field($raw);
		if ($val === '' || $val === '0') delete_term_meta($term_id, $key);
		else update_term_meta($term_id, $key, $val);
	}
}
add_action('created_kus_designer', 'kus_designer_save');
add_action('edited_kus_designer', 'kus_designer_save');

/* Libellé du champ natif « Description » des designers, et sélecteur d'image */
add_action('admin_enqueue_scripts', function () {
	$screen = get_current_screen();
	if (!$screen || $screen->taxonomy !== 'kus_designer') return;
	wp_enqueue_media();
	wp_add_inline_script('jquery-core', <<<'JS'
jQuery(function ($) {
  $('label[for="tag-description"], label[for="description"]').text('Biographie (un paragraphe par ligne vide)');
  $(document).on('click', '.kus-portrait-pick', function (e) {
    e.preventDefault();
    var box = $(this).closest('.kus-portrait');
    var frame = wp.media({ title: 'Portrait', library: { type: 'image' }, multiple: false });
    frame.on('select', function () {
      var a = frame.state().get('selection').first().toJSON();
      box.find('input').val(a.id);
      var src = (a.sizes && a.sizes.thumbnail ? a.sizes.thumbnail.url : a.url);
      box.find('.kus-portrait-preview').html('<img src="' + src + '" alt="" style="max-width:150px;height:auto">');
      box.find('.kus-portrait-clear').prop('hidden', false);
    });
    frame.open();
  });
  $(document).on('click', '.kus-portrait-clear', function (e) {
    e.preventDefault();
    var box = $(this).closest('.kus-portrait');
    box.find('input').val('');
    box.find('.kus-portrait-preview').empty();
    $(this).prop('hidden', true);
  });
});
JS
	);
});
