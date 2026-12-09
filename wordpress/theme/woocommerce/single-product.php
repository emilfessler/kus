<?php
/* Fiche produit : produit.html, remplie avec le produit WooCommerce affiché */
defined('ABSPATH') || exit;
kus_render('produit.html', ['p' => get_post_field('post_name', get_queried_object_id())]);
