/**
 * WhatsApp Provider: Baileys (@whiskeysockets/baileys)
 *
 * Chosen over whatsapp-web.js for the MVP because:
 * - More actively maintained with regular updates
 * - Lighter weight, no Chromium dependency (uses WebSocket directly)
 * - Better session persistence with multi-device support built-in
 * - Cleaner API for sending messages programmatically
 * - Lower memory footprint suitable for server-side usage
 *
 * The interface is designed to be provider-agnostic so it can be
 * swapped for another implementation (e.g. official WhatsApp Business API) later.
 */

import makeWASocket, {
  DisconnectReason,
  useMultiFileAuthState,
  WASocket,
  makeCacheableSignalKeyStore,
} from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import path from 'path';
import fs from 'fs';

export interface WhatsAppProvider {
  connect(sessionDir: string): Promise<void>;
  disconnect(): Promise<void>;
  getQRCode(): string | null;
  isConnected(): boolean;
  sendMessage(phone: string, text: string): Promise<{ success: boolean; error?: string }>;
  onQR(callback: (qr: string) => void): void;
  onConnected(callback: (phone: string) => void): void;
  onDisconnected(callback: (reason: string) => void): void;
}

export class BaileysProvider implements WhatsAppProvider {
  private socket: WASocket | null = null;
  private qrCode: string | null = null;
  private connected = false;
  private qrCallback: ((qr: string) => void) | null = null;
  private connectedCallback: ((phone: string) => void) | null = null;
  private disconnectedCallback: ((reason: string) => void) | null = null;

  onQR(callback: (qr: string) => void): void {
    this.qrCallback = callback;
  }

  onConnected(callback: (phone: string) => void): void {
    this.connectedCallback = callback;
  }

  onDisconnected(callback: (reason: string) => void): void {
    this.disconnectedCallback = callback;
  }

  getQRCode(): string | null {
    return this.qrCode;
  }

  isConnected(): boolean {
    return this.connected;
  }

  async connect(sessionDir: string): Promise<void> {
    const authDir = path.resolve(sessionDir);
    if (!fs.existsSync(authDir)) {
      fs.mkdirSync(authDir, { recursive: true });
    }

    const { state, saveCreds } = await useMultiFileAuthState(authDir);

    this.socket = makeWASocket({
      auth: {
        creds: state.creds,
        keys: makeCacheableSignalKeyStore(state.keys, undefined as any),
      },
      printQRInTerminal: false,
      generateHighQualityLinkPreview: false,
    });

    this.socket.ev.on('creds.update', saveCreds);

    this.socket.ev.on('connection.update', (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        this.qrCode = qr;
        this.qrCallback?.(qr);
      }

      if (connection === 'close') {
        this.connected = false;
        const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
        const reason = DisconnectReason[statusCode as keyof typeof DisconnectReason] || 'unknown';

        if (statusCode !== DisconnectReason.loggedOut) {
          // Reconnect unless logged out
          this.connect(sessionDir).catch(console.error);
        } else {
          this.disconnectedCallback?.(String(reason));
          // Clear session on logout
          if (fs.existsSync(authDir)) {
            fs.rmSync(authDir, { recursive: true, force: true });
          }
        }
      }

      if (connection === 'open') {
        this.connected = true;
        this.qrCode = null;
        const phone = this.socket?.user?.id?.split(':')[0] || '';
        this.connectedCallback?.(phone);
      }
    });
  }

  async disconnect(): Promise<void> {
    if (this.socket) {
      await this.socket.logout();
      this.socket = null;
      this.connected = false;
      this.qrCode = null;
    }
  }

  async sendMessage(
    phone: string,
    text: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.socket || !this.connected) {
      return { success: false, error: 'WhatsApp not connected' };
    }

    try {
      // Normalize phone number: remove spaces, dashes, ensure it has @s.whatsapp.net
      const normalized = phone.replace(/[\s\-\(\)]/g, '').replace(/^\+/, '');
      const jid = normalized.includes('@') ? normalized : `${normalized}@s.whatsapp.net`;

      await this.socket.sendMessage(jid, { text });
      return { success: true };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown send error';
      return { success: false, error: message };
    }
  }
}

// Singleton map of user sessions
const sessions = new Map<string, BaileysProvider>();

export function getSession(userId: string): BaileysProvider | undefined {
  return sessions.get(userId);
}

export function createSession(userId: string): BaileysProvider {
  const existing = sessions.get(userId);
  if (existing) return existing;

  const provider = new BaileysProvider();
  sessions.set(userId, provider);
  return provider;
}

export function removeSession(userId: string): void {
  const session = sessions.get(userId);
  if (session) {
    session.disconnect().catch(console.error);
    sessions.delete(userId);
  }
}
