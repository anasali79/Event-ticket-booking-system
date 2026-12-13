import { beforeEach, describe, expect, it } from 'vitest';
import type { BookingWithEvent } from '../types/api';
import {
  buildOfflinePassSvg,
  buildTicketQrPayload,
  generateQrMatrix,
  isSavedInWallet,
  markSavedInWallet,
} from './ticketPass';

function makeBooking(overrides: Partial<BookingWithEvent> = {}): BookingWithEvent {
  return {
    id: 'bk-wallet-01',
    userId: 'u-1',
    eventId: 'evt-1',
    tickets: 2,
    pricePerTicket: 1450,
    totalPrice: 2900,
    bookedAt: '2026-12-12T08:45:00.000Z',
    status: 'confirmed',
    canCancel: true,
    event: {
      id: 'evt-1',
      eventCode: 'MUM-NH7-26',
      name: 'NH7 Weekender & Friends',
      venue: 'Mahalaxmi Lawns, Pune',
      dateTime: '2026-12-20T14:00:00.000Z',
    },
    ...overrides,
  };
}

describe('ticketPass utilities', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should build a deterministic JSON QR payload with booking and optional trimmed holderName', () => {
    const booking = makeBooking();

    const rawWithHolder = buildTicketQrPayload(booking, '  Anas Ali  ');
    const parsedWithHolder = JSON.parse(rawWithHolder) as Record<string, unknown>;
    expect(parsedWithHolder).toEqual({
      issuer: 'Box Office',
      version: 1,
      bookingId: 'bk-wallet-01',
      eventId: 'evt-1',
      eventCode: 'MUM-NH7-26',
      eventName: 'NH7 Weekender & Friends',
      venue: 'Mahalaxmi Lawns, Pune',
      dateTime: '2026-12-20T14:00:00.000Z',
      tickets: 2,
      pricePerTicket: 1450,
      totalPrice: 2900,
      status: 'confirmed',
      holderName: 'Anas Ali',
    });

    const parsedWithoutHolder = JSON.parse(buildTicketQrPayload(booking, '   ')) as Record<
      string,
      unknown
    >;
    expect(parsedWithoutHolder).not.toHaveProperty('holderName');
  });

  it('should generate a deterministic scannable QR SVG path and matrix size', () => {
    const payload = buildTicketQrPayload(makeBooking());
    const matrixA = generateQrMatrix(payload);
    const matrixB = generateQrMatrix(payload);

    expect(matrixA.size).toBeGreaterThanOrEqual(21);
    expect(matrixA.path).toContain('M');
    expect(matrixA.path).toContain('h1v1h-1z');
    expect(matrixA).toEqual(matrixB);
  });

  it('should render valid escaped standalone offline pass SVG for confirmed and cancelled tickets', () => {
    const confirmedSvg = buildOfflinePassSvg(makeBooking(), 'Anas Ali');
    expect(confirmedSvg).toMatch(/^<svg[\s\S]*<\/svg>$/);
    expect(confirmedSvg).toContain('NH7 Weekender &amp; Friends');
    expect(confirmedSvg).toContain('MUM-NH7-26');
    expect(confirmedSvg).toContain('Mahalaxmi Lawns, Pune');
    expect(confirmedSvg).toContain('Anas Ali');
    expect(confirmedSvg).toContain('₹2,900.00');
    expect(confirmedSvg).toContain('CONFIRMED');
    expect(confirmedSvg).toContain('<path d="M');

    const cancelledSvg = buildOfflinePassSvg(
      makeBooking({
        status: 'cancelled',
        canCancel: false,
        tickets: 1,
        pricePerTicket: 0,
        totalPrice: 0,
      }),
    );
    expect(cancelledSvg).toContain('VOID / CANCELLED');
    expect(cancelledSvg).toContain('Free');
  });

  it('should persist and deduplicate saved wallet pass ids in localStorage', () => {
    expect(isSavedInWallet('bk-wallet-01')).toBe(false);

    markSavedInWallet('bk-wallet-01');
    markSavedInWallet('bk-wallet-01');
    markSavedInWallet('bk-wallet-02');

    expect(isSavedInWallet('bk-wallet-01')).toBe(true);
    expect(isSavedInWallet('bk-wallet-02')).toBe(true);

    const raw = JSON.parse(localStorage.getItem('box_office_wallet_passes') ?? '[]') as string[];
    expect(raw).toEqual(['bk-wallet-01', 'bk-wallet-02']);

    localStorage.setItem('box_office_wallet_passes', '{broken-json');
    expect(isSavedInWallet('bk-wallet-01')).toBe(false);
  });
});
