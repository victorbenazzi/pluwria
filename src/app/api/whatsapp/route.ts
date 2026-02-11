import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createSession, getSession, removeSession } from '@/lib/whatsapp';
import QRCode from 'qrcode';
import path from 'path';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: account } = await supabase
    .from('whatsapp_accounts')
    .select('*')
    .eq('user_id', user.id)
    .single();

  const session = getSession(user.id);
  const qrCode = session?.getQRCode();
  let qrDataUrl: string | null = null;

  if (qrCode) {
    qrDataUrl = await QRCode.toDataURL(qrCode, { width: 256, margin: 2 });
  }

  return NextResponse.json({
    account,
    connected: session?.isConnected() ?? false,
    qrCode: qrDataUrl,
  });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { action } = body;

  if (action === 'connect') {
    const provider = createSession(user.id);
    const sessionDir = path.join(process.cwd(), '.whatsapp-sessions', user.id);

    provider.onConnected(async (phone) => {
      const supabase = await createClient();
      await supabase.from('whatsapp_accounts').upsert(
        {
          user_id: user.id,
          provider: 'baileys',
          connected: true,
          phone_number: phone,
        },
        { onConflict: 'user_id' }
      );
    });

    provider.onDisconnected(async () => {
      const supabase = await createClient();
      await supabase
        .from('whatsapp_accounts')
        .update({ connected: false })
        .eq('user_id', user.id);
    });

    await provider.connect(sessionDir);

    return NextResponse.json({ status: 'connecting' });
  }

  if (action === 'disconnect') {
    removeSession(user.id);
    await supabase
      .from('whatsapp_accounts')
      .update({ connected: false })
      .eq('user_id', user.id);

    return NextResponse.json({ status: 'disconnected' });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
