'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Plus, Megaphone } from 'lucide-react';

interface CampaignRow {
  id: string;
  name: string;
  status: string;
  total_contacts: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
  contact_lists: { name: string; contact_count: number } | null;
  ai_agents: { name: string } | null;
}

const statusColors: Record<string, string> = {
  draft: 'bg-neutral-100 text-neutral-600',
  running: 'bg-black text-white',
  paused: 'bg-neutral-200 text-neutral-700',
  completed: 'bg-neutral-100 text-neutral-600',
  failed: 'bg-red-50 text-red-700',
};

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCampaigns = async () => {
      const res = await fetch('/api/campaigns');
      const data = await res.json();
      setCampaigns(data);
      setLoading(false);
    };
    fetchCampaigns();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Campaigns</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Create and manage your messaging campaigns
          </p>
        </div>
        <Link href="/campaigns/new">
          <Button size="sm">
            <Plus className="h-4 w-4 mr-1.5" />
            New campaign
          </Button>
        </Link>
      </div>

      <Separator />

      {loading ? (
        <p className="text-sm text-neutral-400 py-8 text-center">Loading...</p>
      ) : campaigns.length === 0 ? (
        <p className="text-sm text-neutral-400 py-8 text-center">
          No campaigns yet. Create one to start sending messages.
        </p>
      ) : (
        <div className="space-y-2">
          {campaigns.map((campaign) => (
            <Card key={campaign.id}>
              <CardContent className="flex items-center justify-between py-4">
                <Link
                  href={`/campaigns/${campaign.id}`}
                  className="flex items-center gap-3 hover:opacity-70 transition-opacity flex-1"
                >
                  <Megaphone className="h-4 w-4 text-neutral-400" />
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{campaign.name}</p>
                      <Badge
                        variant="secondary"
                        className={statusColors[campaign.status] || ''}
                      >
                        {campaign.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-neutral-400">
                      {campaign.contact_lists?.name || 'No list'} ·{' '}
                      {campaign.ai_agents?.name || 'No agent'} ·{' '}
                      {campaign.sent_count}/{campaign.total_contacts} sent
                    </p>
                  </div>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
