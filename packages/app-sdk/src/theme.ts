/**
 * Light or dark, the same in every DS app. With no choice made, pages follow
 * the device (GDS reads prefers-color-scheme). A choice is a cookie, so every
 * app on the same site sees it: on localhost every port shares cookies, and on
 * one DS domain a cookie on the parent domain does the same.
 */
export const DS_THEME_COOKIE = 'ds_theme';

export type DsTheme = 'light' | 'dark';

/**
 * Put this in <head> before anything renders, so the chosen theme applies
 * before the first paint (no flash). In a Next.js root layout:
 *
 *   <html lang="en" suppressHydrationWarning>
 *     <head><script dangerouslySetInnerHTML={{ __html: dsThemeScript }} /></head>
 */
export const dsThemeScript = `(function(){try{var m=document.cookie.match(/(?:^|; )${DS_THEME_COOKIE}=(light|dark)(?:;|$)/);if(m)document.documentElement.setAttribute('data-theme',m[1]);}catch(e){}})();`;
