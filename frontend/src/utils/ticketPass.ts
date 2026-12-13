import QRCode from 'qrcode';
import type { BookingWithEvent } from '../types/api';
import { formatINR } from './currency';
import { formatDateTime } from './datetime';

const WALLET_STORAGE_KEY = 'box_office_wallet_passes';

/**
 * Deterministic verification payload encoded inside every digital ticket QR code.
 */
export interface TicketQrPayload {
  issuer: 'Box Office';
  version: 1;
  bookingId: string;
  eventId: string;
  eventCode: string;
  eventName: string;
  venue: string;
  dateTime: string;
  tickets: number;
  pricePerTicket: number;
  totalPrice: number;
  status: BookingWithEvent['status'];
  holderName?: string;
}

/**
 * Compact SVG vector geometry for a generated QR code symbol.
 */
export interface QrMatrixVector {
  size: number;
  path: string;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function readWalletIds(): string[] {
  try {
    const raw = window.localStorage.getItem(WALLET_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return [];
  }
}

/**
 * Serializes booking admission metadata into a deterministic JSON string for the ticket QR code.
 */
export function buildTicketQrPayload(booking: BookingWithEvent, holderName?: string): string {
  const trimmedHolder = holderName?.trim();
  const payload: TicketQrPayload = {
    issuer: 'Box Office',
    version: 1,
    bookingId: booking.id,
    eventId: booking.event.id,
    eventCode: booking.event.eventCode,
    eventName: booking.event.name,
    venue: booking.event.venue,
    dateTime: booking.event.dateTime,
    tickets: booking.tickets,
    pricePerTicket: booking.pricePerTicket,
    totalPrice: booking.totalPrice,
    status: booking.status,
    ...(trimmedHolder ? { holderName: trimmedHolder } : {}),
  };

  return JSON.stringify(payload);
}

/**
 * Generates synchronous QR module geometry as a single crisp SVG `<path>` string.
 */
export function generateQrMatrix(payload: string): QrMatrixVector {
  const content = payload.trim() ? payload : 'BOX-OFFICE';
  const symbol = QRCode.create(content, { errorCorrectionLevel: 'M' });
  const { size } = symbol.modules;
  const commands: string[] = [];

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      if (symbol.modules.get(row, col)) {
        commands.push(`M${col} ${row}h1v1h-1z`);
      }
    }
  }

  return {
    size,
    path: commands.join(''),
  };
}

/**
 * Checks whether a booking pass was already added to the browser Wallet drawer.
 */
export function isSavedInWallet(bookingId: string): boolean {
  return readWalletIds().includes(bookingId);
}

/**
 * Stores a booking pass ID in local Wallet state without creating duplicates.
 */
export function markSavedInWallet(bookingId: string): void {
  const existing = readWalletIds();
  if (existing.includes(bookingId)) {
    return;
  }

  try {
    window.localStorage.setItem(WALLET_STORAGE_KEY, JSON.stringify([...existing, bookingId]));
  } catch {
    // Ignore storage quota or private-browsing blocks silently
  }
}

/**
 * Builds a self-contained offline SVG admission pass embedding event metadata and the scannable QR code.
 */
export function buildOfflinePassSvg(booking: BookingWithEvent, holderName?: string): string {
  const qrPayload = buildTicketQrPayload(booking, holderName);
  const { size, path } = generateQrMatrix(qrPayload);
  const eventFormatted = formatDateTime(booking.event.dateTime);
  const ticketLabel = booking.tickets === 1 ? '1 ticket' : `${booking.tickets} tickets`;
  const totalLabel = formatINR(booking.totalPrice);
  const statusLabel = booking.status === 'cancelled' ? 'VOID / CANCELLED' : 'CONFIRMED';
  const trimmedHolder = holderName?.trim() || 'Guest Pass Holder';
  const qrScale = 148 / size;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="620" viewBox="0 0 420 620" role="img" aria-label="Box Office Event Pass for ${escapeXml(booking.event.name)}">
  <rect width="420" height="620" rx="28" fill="#14181F"/>
  <rect x="0" y="0" width="420" height="10" rx="5" fill="#F7D21A"/>
  <text x="28" y="48" fill="#F7D21A" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="700">Box Office</text>
  <text x="392" y="48" text-anchor="end" fill="#F7F5EC" font-family="ui-monospace, monospace" font-size="13" font-weight="600">${escapeXml(booking.event.eventCode)}</text>
  <text x="28" y="88" fill="#F7F5EC" font-family="system-ui, -apple-system, sans-serif" font-size="22" font-weight="700">${escapeXml(booking.event.name)}</text>
  <text x="28" y="120" fill="#B8C0CC" font-family="system-ui, -apple-system, sans-serif" font-size="13">${escapeXml(booking.event.venue)}</text>
  <text x="28" y="144" fill="#B8C0CC" font-family="system-ui, -apple-system, sans-serif" font-size="13">${escapeXml(eventFormatted.fullLabel)}</text>
  <line x1="28" y1="170" x2="392" y2="170" stroke="#2D3440" stroke-width="1"/>
  <text x="28" y="198" fill="#8C95A4" font-family="system-ui, -apple-system, sans-serif" font-size="11">Admit</text>
  <text x="28" y="218" fill="#F7F5EC" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="600">${escapeXml(ticketLabel)}</text>
  <text x="170" y="198" fill="#8C95A4" font-family="system-ui, -apple-system, sans-serif" font-size="11">Total paid</text>
  <text x="170" y="218" fill="#F7F5EC" font-family="system-ui, -apple-system, sans-serif" font-size="15" font-weight="600">${escapeXml(totalLabel)}</text>
  <text x="392" y="198" text-anchor="end" fill="#8C95A4" font-family="system-ui, -apple-system, sans-serif" font-size="11">Status</text>
  <text x="392" y="218" text-anchor="end" fill="${booking.status === 'cancelled' ? '#FF5E63' : '#70E093'}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="700">${escapeXml(statusLabel)}</text>
  <text x="28" y="256" fill="#8C95A4" font-family="system-ui, -apple-system, sans-serif" font-size="11">Pass holder</text>
  <text x="28" y="276" fill="#F7F5EC" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600">${escapeXml(trimmedHolder)}</text>
  <line x1="20" y1="316" x2="400" y2="316" stroke="#363E4D" stroke-width="1.5" stroke-dasharray="6 6"/>
  <circle cx="0" cy="316" r="14" fill="#F7F5EC"/>
  <circle cx="420" cy="316" r="14" fill="#F7F5EC"/>
  <rect x="116" y="346" width="188" height="188" rx="18" fill="#FFFFFF"/>
  <g transform="translate(136 366) scale(${qrScale.toFixed(4)})">
    <path d="${path}" fill="#12161C"/>
  </g>
  <text x="210" y="564" text-anchor="middle" fill="#B8C0CC" font-family="ui-monospace, monospace" font-size="12">Ref ${escapeXml(booking.id)}</text>
  <text x="210" y="588" text-anchor="middle" fill="#8C95A4" font-family="system-ui, -apple-system, sans-serif" font-size="11">Present QR code at venue entry</text>
</svg>`;
}

/**
 * Triggers a client-side download of the offline SVG ticket pass.
 */
export function downloadOfflinePass(booking: BookingWithEvent, holderName?: string): void {
  const svg = buildOfflinePassSvg(booking, holderName);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const codeSlug = booking.event.eventCode.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  link.href = url;
  link.download = `${codeSlug}-ticket-pass.svg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
