<?php
/* Blog : liste des articles (aussi archives, recherche) */
defined('ABSPATH') || exit;
kus_shell(kus_capture(function () {
	$title = is_home() ? get_the_title((int) get_option('page_for_posts'))
		: (is_search() ? get_search_query() : get_the_archive_title());
	echo '<section class="kus-page kus-blog">';
	echo '<h1 class="kus-title">' . wp_kses_post($title) . '</h1>';
	if (have_posts()) {
		echo '<ul class="kus-posts">';
		while (have_posts()) {
			the_post();
			echo '<li class="kus-post-card"><a href="' . esc_url(get_permalink()) . '">';
			if (has_post_thumbnail()) echo '<figure class="kus-cover">' . get_the_post_thumbnail(null, 'medium_large') . '</figure>';
			echo '<p class="kus-date"><time datetime="' . esc_attr(get_the_date('c')) . '">' . esc_html(get_the_date()) . '</time></p>';
			echo '<h2>' . esc_html(get_the_title()) . '</h2>';
			echo '<p class="kus-excerpt">' . esc_html(wp_strip_all_tags(get_the_excerpt())) . '</p>';
			echo '</a></li>';
		}
		echo '</ul>';
		the_posts_pagination(['mid_size' => 1, 'prev_text' => '←', 'next_text' => '→']);
	}
	echo '</section>';
}));
