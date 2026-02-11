import { createClient } from '@/lib/supabase/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Wifi, WifiOff, MessageSquare, Users, AlertCircle } from 'lucide-react';
import Link from 'next/link';

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Fetch stats
  const [
    { data: whatsappAccount },
    { count: activeCampaigns },
    { data: todayLogs },
    { data: failedLogs },
  ] = await Promise.all([
    supabase
      .from('whatsapp_accounts')
      .select('connected, phone_number')
      .eq('user_id', user!.id)
      .single(),
    supabase
      .from('campaigns')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'running'),
    supabase
      .from('message_logs')
      .select('id')
      .eq('status', 'sent')
      .gte('created_at', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
    supabase
      .from('message_logs')
      .select('id')
      .eq('status', 'failed')
      .gte('created_at', new Date(new Date().setHours(0, 0, 0, 0)).toISOString()),
  ]);

  const isConnected = whatsappAccount?.connected ?? false;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Overview of your WhatsApp messaging platform
        </p>
      </div>

      <Separator />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-neutral-500">
              WhatsApp
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              {isConnected ? (
                <>
                  <Wifi className="h-4 w-4" />
                  <span className="text-sm font-medium">Connected</span>
                  {whatsappAccount?.phone_number && (
                    <span className="text-xs text-neutral-400 font-mono">
                      {whatsappAccount.phone_number}
                    </span>
                  )}
                </>
              ) : (
                <>
                  <WifiOff className="h-4 w-4 text-neutral-400" />
                  <span className="text-sm text-neutral-400">Disconnected</span>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-neutral-500">
              Active Campaigns
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="text-2xl font-semibold">{activeCampaigns ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-neutral-500">
              Sent Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4" />
              <span className="text-2xl font-semibold">{todayLogs?.length ?? 0}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-normal text-neutral-500">
              Failures Today
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-neutral-400" />
              <span className="text-2xl font-semibold">
                {failedLogs?.length ?? 0}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-3">
          {!isConnected && (
            <Link href="/whatsapp">
              <Button variant="outline" size="sm">
                Connect WhatsApp
              </Button>
            </Link>
          )}
          <Link href="/contacts">
            <Button variant="outline" size="sm">
              Manage Contacts
            </Button>
          </Link>
          <Link href="/campaigns/new">
            <Button size="sm">Create Campaign</Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
