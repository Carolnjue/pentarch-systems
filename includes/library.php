<?php
/**
 * Product library: the generated product pages at /products/<slug>/, their titles, descriptions, sharing tags
 * and JSON-LD, the demos at /demo/<slug>/, and a sitemap of the demos.
 *
 * includes/library.json is written by build/build.py (see build/library.py). Do not edit it by hand.
 */
if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/** Everything build/library.py wrote: pages, leads, demos. */
function pss_library() {
	static $lib = null;
	if ( null === $lib ) {
		$f   = PSS_DIR . 'includes/library.json';
		$lib = file_exists( $f ) ? json_decode( (string) file_get_contents( $f ), true ) : array(); // phpcs:ignore WordPress.WP.AlternativeFunctions
		if ( ! is_array( $lib ) ) {
			$lib = array();
		}
		$lib += array( 'pages' => array(), 'leads' => array(), 'demos' => array(), 'index' => array() );
	}
	return $lib;
}

/** JSON-LD per Live Edit block (FAQPage from the page's FAQs, Product for product pages), written by build/build.py. */
function pss_page_ld( $block ) {
	static $ld = null;
	if ( null === $ld ) {
		$f  = PSS_DIR . 'includes/page-ld.json';
		$ld = file_exists( $f ) ? json_decode( (string) file_get_contents( $f ), true ) : array(); // phpcs:ignore WordPress.WP.AlternativeFunctions
		if ( ! is_array( $ld ) ) {
			$ld = array();
		}
	}
	return isset( $ld[ $block ] ) ? (array) $ld[ $block ] : array();
}

/** Print JSON-LD objects. */
function pss_print_ld( $items ) {
	foreach ( (array) $items as $x ) {
		echo '<script type="application/ld+json">' . wp_json_encode( $x, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE ) . '</script>' . "\n";
	}
}

/** The library entry for the page being shown, or null. */
function pss_library_current() {
	static $cur = false;
	if ( false !== $cur ) {
		return $cur;
	}
	$cur = null;
	if ( ! is_page() ) {
		return $cur;
	}
	$p = get_queried_object();
	if ( ! $p || empty( $p->post_parent ) ) {
		return $cur;
	}
	$parent = get_post( $p->post_parent );
	if ( ! $parent || 'products' !== $parent->post_name ) {
		return $cur;
	}
	foreach ( pss_library()['pages'] as $pg ) {
		if ( $pg['slug'] === $p->post_name ) {
			$cur = $pg;
			break;
		}
	}
	return $cur;
}

/* ------------------------------------------------------------------ set-up */

/** Import one block file into Live Edit (placeholders resolved). Returns "Created", "Updated" or "". */
function pss_import_block( $file, $overwrite ) {
	$slug = basename( $file, '.html' );
	$old  = get_page_by_path( $slug, OBJECT, 'ple_block' );
	if ( $old && ! $overwrite ) {
		return '';
	}
	$html = file_get_contents( $file ); // phpcs:ignore WordPress.WP.AlternativeFunctions
	$html = preg_replace_callback(
		'/\{\{icon:([a-z-]+)\}\}/',
		function ( $m ) {
			return pss_icon( $m[1] );
		},
		$html
	);
	$html = preg_replace_callback(
		'/\{\{media:([^}]+)\}\}/',
		function ( $m ) {
			return esc_url( pss_media( trim( $m[1] ) ) );
		},
		$html
	);
	$loc  = 0 === strpos( $slug, 'global-header' ) ? 'body_open' : ( 0 === strpos( $slug, 'global-footer' ) ? 'footer' : 'none' );
	$args = array(
		'post_type'    => 'ple_block',
		'post_status'  => 'publish',
		'post_name'    => $slug,
		'post_content' => wp_slash( $html ),
	);
	if ( $old ) {
		$args['ID'] = $old->ID;
		$id         = wp_update_post( $args );
	} else {
		$args['post_title'] = 'Systems ' . ucwords( str_replace( '-', ' ', $slug ) );
		$id                 = wp_insert_post( $args );
	}
	if ( ! $id || is_wp_error( $id ) ) {
		return '';
	}
	update_post_meta( $id, '_ple_location', $loc );
	return $old ? 'Updated' : 'Created';
}

/** Create or update a page under /products/ for every generated product; unpublish ones that are gone. */
function pss_library_setup() {
	$report = array();
	$parent = get_page_by_path( 'products' );
	if ( ! $parent ) {
		return array( 'Product pages skipped: the Products page does not exist yet.' );
	}
	$keep = array();
	foreach ( pss_library()['pages'] as $pg ) {
		$path = 'products/' . $pg['slug'];
		$p    = get_page_by_path( $path );
		$sc   = '[ple id="' . $pg['block'] . '"]';
		if ( ! $p ) {
			$pid = wp_insert_post(
				array(
					'post_type'    => 'page',
					'post_status'  => 'publish',
					'post_title'   => $pg['title'],
					'post_name'    => $pg['slug'],
					'post_parent'  => $parent->ID,
					'post_content' => $sc,
				)
			);
			if ( $pid && ! is_wp_error( $pid ) ) {
				$p        = get_post( $pid );
				$report[] = 'Created product page: /' . $path . '/';
			}
		} else {
			$upd = array( 'ID' => $p->ID );
			if ( false === strpos( $p->post_content, $sc ) ) {
				$upd['post_content'] = $sc;
			}
			if ( $p->post_title !== $pg['title'] ) {
				$upd['post_title'] = $pg['title'];
			}
			if ( 'publish' !== $p->post_status ) {
				$upd['post_status'] = 'publish';
			}
			if ( count( $upd ) > 1 ) {
				wp_update_post( $upd );
				$report[] = 'Updated product page: /' . $path . '/';
			}
		}
		if ( $p ) {
			update_post_meta( $p->ID, '_wp_page_template', 'pss-canvas' );
			update_post_meta( $p->ID, '_pss_library', 1 );
			$keep[] = (int) $p->ID;
		}
	}
	$old = get_posts(
		array(
			'post_type'      => 'page',
			'post_status'    => 'publish',
			'posts_per_page' => -1,
			'fields'         => 'ids',
			'meta_key'       => '_pss_library', // phpcs:ignore WordPress.DB.SlowDBQuery
			'meta_value'     => 1, // phpcs:ignore WordPress.DB.SlowDBQuery
		)
	);
	foreach ( $old as $id ) {
		if ( ! in_array( (int) $id, $keep, true ) ) {
			wp_update_post( array( 'ID' => $id, 'post_status' => 'draft' ) );
			$report[] = 'Unpublished product page that is no longer in the library: ' . get_the_title( $id );
		}
	}
	update_option( 'pss_library_hash', md5_file( PSS_DIR . 'includes/library.json' ) );
	flush_rewrite_rules();
	return $report;
}

/* After "Update from GitHub": when the library changed, refresh the library blocks and pages without a manual set-up. */
add_action(
	'admin_init',
	function () {
		$f = PSS_DIR . 'includes/library.json';
		if ( ! file_exists( $f ) || ! current_user_can( 'manage_options' ) || ! post_type_exists( 'ple_block' ) || ! get_page_by_path( 'products' ) ) {
			return;
		}
		if ( get_option( 'pss_library_hash' ) === md5_file( $f ) || get_transient( 'pss_library_lock' ) ) {
			return;
		}
		set_transient( 'pss_library_lock', 1, 120 );
		$done = array();
		foreach ( array_merge( array( PSS_DIR . 'blocks/products.html' ), glob( PSS_DIR . 'blocks/product-*.html' ) ) as $b ) {
			if ( file_exists( $b ) && pss_import_block( $b, true ) ) {
				$done[] = basename( $b, '.html' );
			}
		}
		$rep = pss_library_setup();
		delete_transient( 'pss_library_lock' );
		set_transient( 'pss_update_msg', trim( (string) get_transient( 'pss_update_msg' ) . ' Product library refreshed: ' . count( $done ) . ' designs, ' . count( $rep ) . ' page changes.' ), 120 );
	},
	20
);

/* ------------------------------------------------------------------ head: title, description, sharing, JSON-LD */

add_filter(
	'pre_get_document_title',
	function ( $t ) {
		$c = pss_library_current();
		return $c ? $c['doc_title'] : $t;
	},
	20
);

add_action(
	'wp_head',
	function () {
		$c = pss_library_current();
		if ( ! $c ) {
			return;
		}
		$img = PSS_URL . $c['og'];
		$url = get_permalink( get_queried_object_id() );
		echo "\n" . '<meta name="description" content="' . esc_attr( $c['description'] ) . '">' . "\n";
		echo '<meta property="og:type" content="website">' . "\n";
		echo '<meta property="og:site_name" content="Pentarch Systems Solutions">' . "\n";
		echo '<meta property="og:title" content="' . esc_attr( $c['doc_title'] ) . '">' . "\n";
		echo '<meta property="og:description" content="' . esc_attr( $c['description'] ) . '">' . "\n";
		echo '<meta property="og:url" content="' . esc_url( $url ) . '">' . "\n";
		echo '<meta property="og:image" content="' . esc_url( $img ) . '">' . "\n";
		echo '<meta property="og:locale" content="en_GB">' . "\n";
		echo '<meta name="twitter:card" content="summary_large_image">' . "\n";
		echo '<meta name="twitter:image" content="' . esc_url( $img ) . '">' . "\n";
		echo '<meta name="theme-color" content="#0A1530">' . "\n";
		foreach ( (array) $c['jsonld'] as $ld ) {
			if ( isset( $ld['image'] ) ) {
				$ld['image'] = $img;
			}
			if ( isset( $ld['url'] ) && 'Product' === $ld['@type'] ) {
				$ld['url'] = $url;
			}
			pss_print_ld( array( $ld ) );
		}
		pss_print_ld( pss_page_ld( $c['block'] ) );
	},
	2
);

/* Library styles and scripts on /products/ and its product pages. */
add_action(
	'wp_enqueue_scripts',
	function () {
		if ( ! is_page() ) {
			return;
		}
		$p = get_queried_object();
		$on = $p && ( 'products' === $p->post_name || pss_library_current() );
		if ( ! $on ) {
			return;
		}
		wp_enqueue_style( 'pss-library', PSS_URL . 'assets/pss-library.css', array( 'pss' ), PSS_VER . '.' . (int) @filemtime( PSS_DIR . 'assets/pss-library.css' ) );
		wp_enqueue_script( 'pss-library', PSS_URL . 'assets/pss-library.js', array(), PSS_VER . '.' . (int) @filemtime( PSS_DIR . 'assets/pss-library.js' ), true );
	},
	20
);

/* ------------------------------------------------------------------ /demo/<slug>/: the static demos in demos/<slug>/ */

/** File types a demo may serve. PHP and anything else is never served. */
function pss_demo_types() {
	return array(
		'html' => 'text/html; charset=utf-8', 'htm' => 'text/html; charset=utf-8', 'css' => 'text/css; charset=utf-8',
		'js' => 'text/javascript; charset=utf-8', 'mjs' => 'text/javascript; charset=utf-8', 'json' => 'application/json; charset=utf-8',
		'webmanifest' => 'application/manifest+json', 'map' => 'application/json', 'txt' => 'text/plain; charset=utf-8', 'csv' => 'text/csv; charset=utf-8',
		'xml' => 'application/xml', 'svg' => 'image/svg+xml', 'png' => 'image/png', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg',
		'gif' => 'image/gif', 'webp' => 'image/webp', 'avif' => 'image/avif', 'ico' => 'image/x-icon', 'woff' => 'font/woff',
		'woff2' => 'font/woff2', 'ttf' => 'font/ttf', 'otf' => 'font/otf', 'wasm' => 'application/wasm', 'mp4' => 'video/mp4',
		'webm' => 'video/webm', 'mp3' => 'audio/mpeg', 'pdf' => 'application/pdf', 'geojson' => 'application/geo+json',
		'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	);
}

add_action(
	'init',
	function () {
		if ( is_admin() || empty( $_SERVER['REQUEST_URI'] ) ) {
			return;
		}
		$path = (string) wp_parse_url( wp_unslash( $_SERVER['REQUEST_URI'] ), PHP_URL_PATH ); // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
		$home = untrailingslashit( (string) wp_parse_url( home_url( '/' ), PHP_URL_PATH ) );
		$pre  = $home . '/demo';
		if ( $path !== $pre && 0 !== strpos( $path, $pre . '/' ) ) {
			return;
		}
		$rel = rawurldecode( substr( $path, strlen( $pre ) ) );
		if ( '' === $rel || '/' === $rel ) {
			wp_safe_redirect( home_url( '/products/' ), 302 );
			exit;
		}
		if ( ! preg_match( '#^/([a-z0-9][a-z0-9-]*)(/.*)?$#', $rel, $m ) ) {
			return;
		}
		$base = realpath( PSS_DIR . 'demos/' . $m[1] );
		if ( ! $base || ! is_file( $base . '/index.html' ) ) {
			return; // not a demo: WordPress shows its 404 page
		}
		$sub = isset( $m[2] ) ? $m[2] : '';
		if ( '' === $sub ) {
			wp_safe_redirect( home_url( '/demo/' . $m[1] . '/' ), 301 );
			exit;
		}
		$file = $base . $sub;
		if ( '/' === substr( $sub, -1 ) ) {
			$file .= 'index.html';
		}
		$real = realpath( $file );
		if ( $real && is_dir( $real ) ) {
			$real = realpath( $real . '/index.html' );
		}
		$types = pss_demo_types();
		$ext   = $real ? strtolower( pathinfo( $real, PATHINFO_EXTENSION ) ) : '';
		if ( ! $real || 0 !== strpos( $real, $base . DIRECTORY_SEPARATOR ) || ! is_file( $real ) || ! isset( $types[ $ext ] ) ) {
			status_header( 404 );
			nocache_headers();
			header( 'Content-Type: text/plain; charset=utf-8' );
			echo 'Not found.';
			exit;
		}
		$mtime = filemtime( $real );
		$etag  = '"' . md5( $real . $mtime . filesize( $real ) ) . '"';
		header( 'Content-Type: ' . $types[ $ext ] );
		header( 'X-Content-Type-Options: nosniff' );
		header( 'Last-Modified: ' . gmdate( 'D, d M Y H:i:s', $mtime ) . ' GMT' );
		header( 'ETag: ' . $etag );
		header( 'Cache-Control: ' . ( in_array( $ext, array( 'html', 'htm', 'json', 'webmanifest' ), true ) ? 'no-cache' : 'public, max-age=604800' ) );
		if ( isset( $_SERVER['HTTP_IF_NONE_MATCH'] ) && trim( wp_unslash( $_SERVER['HTTP_IF_NONE_MATCH'] ) ) === $etag ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			status_header( 304 );
			exit;
		}
		status_header( 200 );
		header( 'Content-Length: ' . filesize( $real ) );
		if ( 'HEAD' !== ( isset( $_SERVER['REQUEST_METHOD'] ) ? $_SERVER['REQUEST_METHOD'] : 'GET' ) ) { // phpcs:ignore WordPress.Security.ValidatedSanitizedInput
			readfile( $real ); // phpcs:ignore WordPress.WP.AlternativeFunctions
		}
		exit;
	},
	0
);

/* ------------------------------------------------------------------ sitemap: the demos */

add_action(
	'init',
	function () {
		if ( ! function_exists( 'wp_register_sitemap_provider' ) || ! class_exists( 'WP_Sitemaps_Provider' ) ) {
			return;
		}
		if ( ! class_exists( 'PSS_Demo_Sitemap' ) ) {
			/** Lists /demo/<slug>/ for every demo in the library. */
			class PSS_Demo_Sitemap extends WP_Sitemaps_Provider {
				public function __construct() {
					$this->name        = 'demos';
					$this->object_type = 'demos';
				}
				public function get_url_list( $page_num, $object_subtype = '' ) {
					if ( $page_num > 1 ) {
						return array();
					}
					$out = array();
					foreach ( (array) pss_library()['demos'] as $d ) {
						$f = PSS_DIR . 'demos/' . $d . '/index.html';
						if ( file_exists( $f ) ) {
							$out[] = array(
								'loc'     => home_url( '/demo/' . $d . '/' ),
								'lastmod' => gmdate( 'c', filemtime( $f ) ),
							);
						}
					}
					return $out;
				}
				public function get_max_num_pages( $object_subtype = '' ) {
					return 1;
				}
			}
		}
		wp_register_sitemap_provider( 'demos', new PSS_Demo_Sitemap() );
	},
	20
);
