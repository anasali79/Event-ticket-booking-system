import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useDocumentTitle } from './useDocumentTitle';

describe('useDocumentTitle', () => {
  afterEach(() => {
    document.title = '';
  });

  it('should set document.title with the Box Office suffix and update when title changes', () => {
    const { rerender } = renderHook(({ title }) => useDocumentTitle(title), {
      initialProps: { title: 'Events' },
    });
    expect(document.title).toBe('Events | Box Office');

    rerender({ title: 'My bookings' });
    expect(document.title).toBe('My bookings | Box Office');
  });

  it('should fall back to Box Office when title is empty', () => {
    renderHook(() => useDocumentTitle(''));
    expect(document.title).toBe('Box Office');
  });
});
