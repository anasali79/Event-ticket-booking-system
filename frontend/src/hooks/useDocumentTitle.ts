import { useEffect } from 'react';

const SITE_TITLE = 'Box Office';

/**
 * Updates `document.title` to `"<Page> | Box Office"` for the active route.
 */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE;
  }, [title]);
}
