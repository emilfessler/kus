<?php
/* Page introuvable : retour à l'accueil */
defined('ABSPATH') || exit;
wp_safe_redirect(home_url('/'), 302);
exit;
