<?php
/**
 * KUS — design des e-mails WooCommerce (confirmation de commande, nouvelle commande, etc.).
 *
 * Aucun modèle WooCommerce n'est copié : on fixe les couleurs et le logo par les options,
 * on ajoute la feuille de style KUS à la fin de celle de WooCommerce (qui l'inline), et on
 * remplace le pied de page. Les mises à jour de WooCommerce restent donc sans risque.
 * Les couleurs sont celles du site (styles.css) ; le logo est le logo final, en sable,
 * comme dans le pied de page du site.
 */
defined('ABSPATH') || exit;

/** Couleurs et logo, imposés par le thème (les réglages de WooCommerce › E-mails sont ignorés). */
function kus_email_options(): array {
	return [
		'woocommerce_email_base_color'            => '#304533', // vert KUS : liens, accents
		'woocommerce_email_background_color'      => '#d6cfc7', // sable : fond autour de l'e-mail
		'woocommerce_email_body_background_color' => '#f7f6f0', // papier : corps de l'e-mail
		'woocommerce_email_text_color'            => '#393b3a', // encre
		'woocommerce_email_footer_text_color'     => '#393b3a',
		'woocommerce_email_header_image'          => KUS_URI . '/emails/logo-kus.png',
		'woocommerce_email_header_image_width'    => '47',
		'woocommerce_email_header_alignment'      => 'left',
	];
}
foreach (kus_email_options() as $kus_option => $kus_value) {
	add_filter('pre_option_' . $kus_option, static fn() => $kus_value);
	add_filter('pre_transient_' . $kus_option, static fn() => $kus_value); // aperçu de l'admin
}

/** Pied de page : les coordonnées du pied de page du site. */
add_filter('woocommerce_email_footer_text', static function () {
	$home = esc_url(home_url('/'));
	return '<a href="' . $home . '">kus.design</a> — Morges - Suisse<br>'
		. 'Vente en ligne - livraisons<br>'
		. 'Showroom expo-vente sur rendez-vous<br>'
		. 'Nous contacter au <a href="tel:+41796214794">079 621 47 94</a><br>'
		. '<a href="mailto:heike@kus.design">heike@kus.design</a>';
}, 20);

/**
 * Les e-mails partent de commandes@kus.design, mais c'est Heike qui répond :
 * l'adresse de contact affichée dans les textes ({store_email}) est heike@kus.design.
 */
add_filter('woocommerce_email_format_string', static function ($string) {
	return is_string($string) ? str_replace('commandes@kus.design', 'heike@kus.design', $string) : $string;
});

/** Photos des articles un peu plus grandes que les 48 px de WooCommerce. */
add_filter('woocommerce_email_order_items_args', static function (array $args): array {
	if (!empty($args['show_image'])) {
		$args['image_size'] = [72, 72];
	}
	return $args;
});

/** Feuille de style KUS, ajoutée après celle de WooCommerce. */
add_filter('woocommerce_email_styles', static function (string $css): string {
	$fonts = KUS_URI . '/site/assets/fonts/';
	$mono  = "'DM Mono', 'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace";
	return $css . <<<CSS

@font-face { font-family: 'DM Mono'; font-style: normal; font-weight: 400;
	src: url({$fonts}aFTU7PB1QTsUX8KYthqQBK6PYK0.woff2) format('woff2'); }
@font-face { font-family: 'DM Mono'; font-style: normal; font-weight: 500;
	src: url({$fonts}aFTR7PB1QTsUX8KYvumzEYOtbYf-Vlg.woff2) format('woff2'); }

body, #outer_wrapper { background-color: #d6cfc7 !important; }
#wrapper { padding: 40px 0 !important; }
#inner_wrapper { background-color: #f7f6f0 !important; border-radius: 0 !important; }
#template_container, #template_header, #template_body, #body_content { background-color: #f7f6f0 !important; border-radius: 0 !important; }

#template_header_image { background-color: #304533 !important; padding: 36px 40px 32px !important; }
#template_header_image p { margin: 0 !important; text-align: left !important; }
#template_header_image img { width: 47px !important; height: auto !important; display: block; }

#template_header, #header_wrapper, #body_content_inner, #body_content table td, #body_content table th,
h1, h2, h3, p, td, th, b, strong, .address, .address-title, .font-family, .email-logo-text, #template_footer #credit {
	font-family: {$mono} !important;
}
#header_wrapper { padding: 44px 40px 4px !important; }
h1, #header_wrapper h1 {
	color: #393b3a !important; font-size: 28px !important; font-weight: 400 !important;
	line-height: 1.25 !important; letter-spacing: -0.01em; text-align: left !important;
}
#body_content_inner_cell { padding: 16px 40px 44px !important; }
#body_content_inner { color: #393b3a !important; font-size: 14px !important; line-height: 1.6 !important; }
#body_content p { margin: 0 0 14px !important; }
h2, .email-order-detail-heading {
	color: #304533 !important; font-size: 17px !important; font-weight: 500 !important;
	line-height: 1.4 !important; margin: 32px 0 14px !important;
}
h2.email-order-detail-heading span { color: #393b3a !important; font-size: 13px !important; font-weight: 400 !important; }
h3 { color: #304533 !important; font-size: 15px !important; font-weight: 500 !important; }
a, .link, #body_content a { color: #304533 !important; text-decoration: underline !important; }

.hr { border-bottom: 1px solid #393b3a !important; opacity: .15 !important; }
.td, #body_content table .email-order-details td, #body_content table .email-order-details th,
#body_content .email-order-details tbody tr:last-child td, #body_content .email-order-details tfoot tr:first-child th {
	border-color: rgba(57, 59, 58, .15) !important; color: #393b3a !important;
}
#body_content .order-item-data img, .email-order-details img { border-radius: 0 !important; }
.email-order-item-meta, #body_content td ul.wc-item-meta { color: #393b3a !important; opacity: .75; font-size: 13px !important; }
#body_content .email-order-details .order-totals th, #body_content .email-order-details .order-totals td { font-weight: 400 !important; }
#body_content .email-order-details .order-totals-total th,
#body_content .email-order-details .order-totals-total td { color: #304533 !important; font-size: 17px !important; font-weight: 500 !important; }
#body_content hr { border-top-color: transparent !important; margin: 0 !important; }
.address-title { color: #304533 !important; font-size: 13px !important; font-weight: 500 !important; }
.address { border: 0 !important; padding: 8px 0 !important; color: #393b3a !important; font-style: normal !important; line-height: 1.6 !important; }
.email-additional-content p, .email-additional-content-aligned p { text-align: left !important; color: #393b3a !important; }

#template_footer, #template_footer td { background-color: #304533 !important; }
#template_footer #credit {
	border-top: 0 !important; color: #d6cfc7 !important; font-size: 12px !important;
	line-height: 1.7 !important; text-align: left !important; padding: 32px 40px 36px !important;
}
#template_footer #credit a { color: #d6cfc7 !important; text-decoration: none !important; }

@media screen and (max-width: 600px) {
	#wrapper { padding: 0 !important; }
	#template_header_image { padding: 28px 24px 24px !important; }
	#header_wrapper { padding: 32px 24px 4px !important; }
	#header_wrapper h1 { font-size: 23px !important; }
	#body_content_inner_cell { padding: 12px 24px 32px !important; }
	#body_content_inner { font-size: 13px !important; }
	#template_footer #credit { padding: 28px 24px 32px !important; }
}
CSS;
});
