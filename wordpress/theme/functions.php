<?php
/**
 * KUS — thème WordPress.
 *
 * Le dossier site/ contient le site statique tel quel (HTML, CSS, JS, images, 3D).
 * Les pages du design (accueil, catégories, fiche produit, designers) sont ces fichiers HTML,
 * servis par WordPress avec les liens adaptés ; les données (produits, designers) viennent de
 * WooCommerce et sont fournies au JavaScript sous la même forme que catalogue.js / designers.js.
 */
defined('ABSPATH') || exit;

define('KUS_VERSION', '1.0.15');
define('KUS_DIR', get_template_directory());
define('KUS_URI', get_template_directory_uri());

foreach (['setup', 'fields', 'data', 'render', 'checkout', 'import', 'editor', 'privacy', 'emails','forms'] as $kus_file) {
	require KUS_DIR . '/inc/' . $kus_file . '.php';
}
