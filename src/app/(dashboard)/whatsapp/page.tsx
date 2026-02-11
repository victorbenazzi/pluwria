'use client';

import { useEffect, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Wifi, WifiOff, RefreshCw, Loader2 } from 'lucide-react';

export default function WhatsAppPage() {
  const [connected, setConnected] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [phone, setPhone] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);

  const fetchStatus = useCallback(async () => {
    const res = await fetch('/api/whatsapp');
    const data = await res.json();
    setConnected(data.connected);
    setQrCode(data.qrCode);
    setPhone(data.account?.phone_number || null);
    return data;
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (!polling) return;
    const interval = setInterval(async () => {
      const data = await fetchStatus();
      if (data.connected) {
        setPolling(false);
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [polling, fetchStatus]);

  const handleConnect = async () => {
    setLoading(true);
    await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'connect' }),
    });
    setPolling(true);
    // Wait a moment for QR to generate
    setTimeout(() => {
      fetchStatus();
      setLoading(false);
    }, 2000);
  };

  const handleDisconnect = async () => {
    setLoading(true);
    await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'disconnect' }),
    });
    setConnected(false);
    setQrCode(null);
    setPhone(null);
    setLoading(false);
  };

  const handleRefreshQR = async () => {
    setLoading(true);
    await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'connect' }),
    });
    setTimeout(async () => {
      await fetchStatus();
      setLoading(false);
    }, 2000);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">WhatsApp Connection</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Connect your WhatsApp account to send messages
        </p>
      </div>

      <Separator />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base font-medium">Connection Status</CardTitle>
          <Badge variant={connected ? 'default' : 'secondary'}>
            {connected ? (
              <span className="flex items-center gap-1.5">
                <Wifi className="h-3 w-3" /> Connected
              </span>
            ) : (
              <span className="flex items-center gap-1.5">
                <WifiOff className="h-3 w-3" /> Disconnected
              </span>
            )}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          {connected && phone && (
            <p className="text-sm text-neutral-600">
              Connected as <span className="font-mono font-medium">{phone}</span>
            </p>
          )}

          {!connected && qrCode && (
            <div className="flex flex-col items-center gap-4 py-4">
              <p className="text-sm text-neutral-500">
                Scan this QR code with WhatsApp on your phone
              </p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrCode}
                alt="WhatsApp QR Code"
                className="w-64 h-64 border border-border rounded-lg"
              />
              <p className="text-xs text-neutral-400">
                Open WhatsApp &gt; Linked Devices &gt; Link a Device
              </p>
            </div>
          )}

          {!connected && !qrCode && !loading && (
            <p className="text-sm text-neutral-500 py-4">
              Click Connect to generate a QR code and link your WhatsApp.
            </p>
          )}

          {loading && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-neutral-400" />
            </div>
          )}

          <div className="flex gap-2">
            {!connected && (
              <Button onClick={handleConnect} disabled={loading}>
                Connect
              </Button>
            )}
            {!connected && qrCode && (
              <Button variant="outline" onClick={handleRefreshQR} disabled={loading}>
                <RefreshCw className="h-4 w-4 mr-1.5" />
                Refresh QR
              </Button>
            )}
            {connected && (
              <Button variant="outline" onClick={handleDisconnect} disabled={loading}>
                Disconnect
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
