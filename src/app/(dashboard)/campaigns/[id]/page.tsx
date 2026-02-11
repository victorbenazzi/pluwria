'use client';

import { useEffect, useState, use, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ArrowLeft, Play, Pause, Square } from 'lucide-react';
import Link from 'next/link';
import type { Campaign, CampaignStep, MessageLog } from '@/types/database';

interface JobStats {
  pending: number;
  processing: number;
  sent: number;
  failed: number;
  skipped: number;
}

const statusColors: Record<string, string> = {
  draft: 'bg-neutral-100 text-neutral-600',
  running: 'bg-black text-white',
  paused: 'bg-neutral-200 text-neutral-700',
  completed: 'bg-neutral-100 text-neutral-600',
  failed: 'bg-red-50 text-red-700',
};

const logStatusColors: Record<string, string> = {
  sent: 'text-black',
  failed: 'text-red-600',
  skipped: 'text-neutral-400',
};

export default function CampaignDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: campaignId } = use(params);
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [steps, setSteps] = useState<CampaignStep[]>([]);
  const [logs, setLogs] = useState<MessageLog[]>([]);
  const [jobStats, setJobStats] = useState<JobStats>({
    pending: 0,
    processing: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
  });
  const [actionLoading, setActionLoading] = useState(false);
  const [listName, setListName] = useState('');
  const [agentName, setAgentName] = useState('');

  const fetchCampaign = useCallback(async () => {
    const res = await fetch(`/api/campaigns/${campaignId}`);
    const data = await res.json();
    setCampaign(data.campaign);
    setSteps(data.steps || []);
    setLogs(data.logs || []);
    setJobStats(data.jobStats || { pending: 0, processing: 0, sent: 0, failed: 0, skipped: 0 });
    if (data.campaign?.contact_lists) setListName(data.campaign.contact_lists.name);
    if (data.campaign?.ai_agents) setAgentName(data.campaign.ai_agents.name);
  }, [campaignId]);

  useEffect(() => {
    fetchCampaign();
  }, [fetchCampaign]);

  useEffect(() => {
    if (campaign?.status !== 'running') return;
    const interval = setInterval(fetchCampaign, 5000);
    return () => clearInterval(interval);
  }, [campaign?.status, fetchCampaign]);

  const handleAction = async (action: string) => {
    setActionLoading(true);
    await fetch(`/api/campaigns/${campaignId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    await fetchCampaign();
    setActionLoading(false);
  };

  if (!campaign) {
    return <p className="text-sm text-neutral-400 py-8 text-center">Loading...</p>;
  }

  const totalJobs = jobStats.pending + jobStats.processing + jobStats.sent + jobStats.failed + jobStats.skipped;
  const progress = totalJobs > 0 ? ((jobStats.sent + jobStats.failed + jobStats.skipped) / totalJobs) * 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/campaigns">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight">
                {campaign.name}
              </h1>
              <Badge
                variant="secondary"
                className={statusColors[campaign.status] || ''}
              >
                {campaign.status}
              </Badge>
            </div>
            <p className="text-sm text-neutral-500 mt-0.5">
              {listName} · {agentName}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {(campaign.status === 'draft' || campaign.status === 'paused') && (
            <Button
              size="sm"
              onClick={() =>
                handleAction(campaign.status === 'draft' ? 'start' : 'resume')
              }
              disabled={actionLoading}
            >
              <Play className="h-4 w-4 mr-1" />
              {campaign.status === 'draft' ? 'Start' : 'Resume'}
            </Button>
          )}
          {campaign.status === 'running' && (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleAction('pause')}
                disabled={actionLoading}
              >
                <Pause className="h-4 w-4 mr-1" />
                Pause
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleAction('stop')}
                disabled={actionLoading}
              >
                <Square className="h-4 w-4 mr-1" />
                Stop
              </Button>
            </>
          )}
        </div>
      </div>

      <Separator />

      {/* Progress */}
      <Card>
        <CardContent className="py-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-neutral-500">Progress</span>
            <span className="font-mono">
              {jobStats.sent + jobStats.failed + jobStats.skipped} / {totalJobs}
            </span>
          </div>
          <Progress value={progress} className="h-2" />
          <div className="flex gap-4 text-xs text-neutral-500">
            <span>Sent: {jobStats.sent}</span>
            <span>Failed: {jobStats.failed}</span>
            <span>Skipped: {jobStats.skipped}</span>
            <span>Pending: {jobStats.pending}</span>
            <span>Processing: {jobStats.processing}</span>
          </div>
        </CardContent>
      </Card>

      {/* Steps */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Steps ({steps.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {steps.map((step) => (
              <div
                key={step.id}
                className="flex items-center justify-between border border-border rounded-md p-3"
              >
                <span className="text-sm font-medium">Step {step.step_order}</span>
                <span className="text-xs text-neutral-400">
                  {step.delay_after_seconds > 0
                    ? `Wait ${step.delay_after_seconds}s before`
                    : 'Immediate'}
                  {step.prompt_override && ' · Custom prompt'}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Cadence info */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">Cadence</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <p className="text-neutral-500">Base delay</p>
              <p className="font-mono">{campaign.base_delay_seconds}s</p>
            </div>
            <div>
              <p className="text-neutral-500">Jitter</p>
              <p className="font-mono">
                {campaign.jitter_min_seconds}–{campaign.jitter_max_seconds}s
              </p>
            </div>
            <div>
              <p className="text-neutral-500">Rate limits</p>
              <p className="font-mono">
                {campaign.max_per_minute}/min, {campaign.max_per_hour}/hr
              </p>
            </div>
            <div>
              <p className="text-neutral-500">Sending window</p>
              <p className="font-mono">
                {campaign.sending_hours_start}–{campaign.sending_hours_end}
              </p>
            </div>
            <div>
              <p className="text-neutral-500">Timezone</p>
              <p className="font-mono">{campaign.sending_timezone}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Message logs */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Message Logs ({logs.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {logs.length === 0 ? (
            <p className="text-sm text-neutral-400 py-6 text-center">
              No messages sent yet.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Contact</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="font-medium">
                      {log.contact_name}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {log.contact_phone}
                    </TableCell>
                    <TableCell>
                      <span className={logStatusColors[log.status] || ''}>
                        {log.status}
                      </span>
                      {log.error_message && (
                        <span className="text-xs text-red-400 ml-1">
                          ({log.error_message})
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-neutral-500 text-xs">
                      {log.sent_at
                        ? new Date(log.sent_at).toLocaleString()
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
