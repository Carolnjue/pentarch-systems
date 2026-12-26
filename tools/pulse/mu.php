<?php
/**
 * Plugin Name: Pentarch Pulse
 * Description: Cookie-free visit and click analytics for this site (Pentarch Pulse, by Pentarch Systems).
 */
add_action('wp_footer', function () {
	if (is_user_logged_in() || is_admin()) { return; }
	echo '<script src="https://pentarchsystemssolutions.co.ke/pulse/p.js" defer></script>' . "\n";
}, 99);
