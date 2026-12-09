<?php
/* Pages WordPress (panier, paiement, compte, mentions…) dans l'en-tête et le pied du site */
defined('ABSPATH') || exit;
kus_shell(kus_capture(function () {
	while (have_posts()) {
		the_post();
		echo '<article class="kus-page">';
		the_title('<h1 class="kus-title">', '</h1>');
		echo '<div class="kus-content">';
		the_content();
		echo '</div></article>';
	}
}));
