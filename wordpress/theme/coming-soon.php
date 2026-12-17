<?php
/**
 * Page d'attente « Bientôt disponible » (mode Visibilité du site de WooCommerce).
 * WooCommerce charge ce fichier à la place de sa page par défaut, pour les visiteurs non connectés.
 * Page autonome : uniquement les fichiers du site (police DM Mono hébergée, logo, « KUS »), aucun script tiers.
 * Textes repris du site (pied de page) et de WooCommerce (« Bientôt disponible », « Se connecter »).
 */
defined('ABSPATH') || exit;
$a = KUS_URI . '/site/assets/';
$v = KUS_VERSION;
?><!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>KUS — Bientôt disponible</title>
<link rel="icon" href="<?php echo esc_url($a . 'logo.svg'); ?>" type="image/svg+xml">
<link rel="stylesheet" href="<?php echo esc_url($a . 'dm-mono.css?v=' . $v); ?>">
<link rel="stylesheet" href="<?php echo esc_url(KUS_URI . '/coming-soon.css?v=' . $v); ?>">
</head>
<body class="kus-soon">
<header class="soon-head">
  <img class="soon-logo" src="<?php echo esc_url($a . 'logo.svg'); ?>" width="47" height="52" alt="KUS">
  <a class="soon-login" href="<?php echo esc_url(wp_login_url(home_url('/'))); ?>">Se connecter</a>
</header>
<main class="soon-main">
  <h1 class="soon-word"><img src="<?php echo esc_url($a . 'kus-wordmark.svg'); ?>" width="1363" height="463" alt="KUS"></h1>
  <p class="soon-text">Bientôt disponible</p>
</main>
<footer class="soon-foot">
  <ul class="soon-info">
    <li>Morges - Suisse</li>
    <li>Showroom expo-vente sur rendez-vous</li>
    <li><a href="tel:+41796214794">079 621 47 94</a></li>
    <li><a href="mailto:heike@kus.design">heike@kus.design</a></li>
  </ul>
  <ul class="soon-social">
    <li><a href="https://www.facebook.com/kusdesign-908105879392992" aria-label="Facebook" rel="noopener" target="_blank"><span class="soon-icon" style="--icon:url(<?php echo esc_url($a . 'facebook.svg'); ?>)"></span></a></li>
    <li><a href="https://www.instagram.com/kus.design" aria-label="Instagram" rel="noopener" target="_blank"><span class="soon-icon" style="--icon:url(<?php echo esc_url($a . 'instagram.svg'); ?>)"></span></a></li>
  </ul>
</footer>
</body>
</html>
