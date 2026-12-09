<?php
/* Article du blog */
defined('ABSPATH') || exit;
kus_shell(kus_capture(function () {
	while (have_posts()) {
		the_post();
		echo '<article class="kus-page kus-post">';
		echo '<p class="kus-date"><time datetime="' . esc_attr(get_the_date('c')) . '">' . esc_html(get_the_date()) . '</time></p>';
		the_title('<h1 class="kus-title">', '</h1>');
		if (has_post_thumbnail()) echo '<figure class="kus-cover">' . get_the_post_thumbnail(null, 'large') . '</figure>';
		echo '<div class="kus-content">';
		the_content();
		echo '</div></article>';
	}
}));
