'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import type { ContactList, AIAgent } from '@/types/database';

interface StepForm {
  step_order: number;
  delay_after_seconds: number;
  prompt_override: string;
}

export default function NewCampaignPage() {
  const router = useRouter();
  const [lists, setLists] = useState<ContactList[]>([]);
  const [agents, setAgents] = useState<AIAgent[]>([]);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    list_id: '',
    agent_id: '',
    base_delay_seconds: 10,
    jitter_min_seconds: 0,
    jitter_max_seconds: 7,
    max_per_minute: 5,
    max_per_hour: 100,
    sending_hours_start: '09:00',
    sending_hours_end: '18:00',
    sending_timezone: 'America/Sao_Paulo',
  });

  const [steps, setSteps] = useState<StepForm[]>([
    { step_order: 1, delay_after_seconds: 0, prompt_override: '' },
  ]);

  useEffect(() => {
    Promise.all([
      fetch('/api/contacts').then((r) => r.json()),
      fetch('/api/agents').then((r) => r.json()),
    ]).then(([listsData, agentsData]) => {
      setLists(listsData);
      setAgents(agentsData);
    });
  }, []);

  const addStep = () => {
    setSteps([
      ...steps,
      {
        step_order: steps.length + 1,
        delay_after_seconds: 86400,
        prompt_override: '',
      },
    ]);
  };

  const removeStep = (index: number) => {
    if (steps.length <= 1) return;
    const newSteps = steps.filter((_, i) => i !== index);
    setSteps(newSteps.map((s, i) => ({ ...s, step_order: i + 1 })));
  };

  const updateStep = (index: number, field: string, value: string | number) => {
    const newSteps = [...steps];
    newSteps[index] = { ...newSteps[index], [field]: value };
    setSteps(newSteps);
  };

  const handleCreate = async () => {
    setSaving(true);
    const res = await fetch('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...form,
        steps: steps.map((s) => ({
          ...s,
          prompt_override: s.prompt_override || null,
        })),
      }),
    });

    if (res.ok) {
      const data = await res.json();
      router.push(`/campaigns/${data.id}`);
    }
    setSaving(false);
  };

  const formatDelay = (seconds: number): string => {
    if (seconds === 0) return 'Immediately';
    if (seconds < 60) return `${seconds}s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
    return `${Math.floor(seconds / 86400)}d`;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/campaigns">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">New Campaign</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            Set up your messaging campaign
          </p>
        </div>
      </div>

      <Separator />

      <div className="space-y-6">
        {/* Basics */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">Basics</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Campaign name</Label>
              <Input
                placeholder="e.g. January Outreach"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Contact list</Label>
                <select
                  className="w-full border border-border rounded-md px-3 py-2 text-sm"
                  value={form.list_id}
                  onChange={(e) => setForm({ ...form, list_id: e.target.value })}
                >
                  <option value="">Select a list...</option>
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.contact_count} contacts)
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>AI Agent</Label>
                <select
                  className="w-full border border-border rounded-md px-3 py-2 text-sm"
                  value={form.agent_id}
                  onChange={(e) => setForm({ ...form, agent_id: e.target.value })}
                >
                  <option value="">Select an agent...</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.model})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Cadence */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">Cadence & Rate Limits</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Base delay (seconds)</Label>
                <Input
                  type="number"
                  min={5}
                  value={form.base_delay_seconds}
                  onChange={(e) =>
                    setForm({ ...form, base_delay_seconds: parseInt(e.target.value) || 10 })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Jitter min (seconds)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.jitter_min_seconds}
                  onChange={(e) =>
                    setForm({ ...form, jitter_min_seconds: parseInt(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Jitter max (seconds)</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.jitter_max_seconds}
                  onChange={(e) =>
                    setForm({ ...form, jitter_max_seconds: parseInt(e.target.value) || 7 })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Max per minute</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.max_per_minute}
                  onChange={(e) =>
                    setForm({ ...form, max_per_minute: parseInt(e.target.value) || 5 })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Max per hour</Label>
                <Input
                  type="number"
                  min={1}
                  value={form.max_per_hour}
                  onChange={(e) =>
                    setForm({ ...form, max_per_hour: parseInt(e.target.value) || 100 })
                  }
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Send from</Label>
                <Input
                  type="time"
                  value={form.sending_hours_start}
                  onChange={(e) =>
                    setForm({ ...form, sending_hours_start: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Send until</Label>
                <Input
                  type="time"
                  value={form.sending_hours_end}
                  onChange={(e) =>
                    setForm({ ...form, sending_hours_end: e.target.value })
                  }
                />
              </div>
              <div className="space-y-2">
                <Label>Timezone</Label>
                <Input
                  value={form.sending_timezone}
                  onChange={(e) =>
                    setForm({ ...form, sending_timezone: e.target.value })
                  }
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Steps */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base font-medium">
              Steps ({steps.length})
            </CardTitle>
            <Button variant="outline" size="sm" onClick={addStep}>
              <Plus className="h-4 w-4 mr-1" />
              Add step
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {steps.map((step, index) => (
              <div
                key={index}
                className="border border-border rounded-lg p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Step {step.step_order}</span>
                  {steps.length > 1 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => removeStep(index)}
                      className="text-neutral-400 hover:text-red-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
                {index > 0 && (
                  <div className="space-y-2">
                    <Label>
                      Wait before this step ({formatDelay(step.delay_after_seconds)})
                    </Label>
                    <Input
                      type="number"
                      min={0}
                      value={step.delay_after_seconds}
                      onChange={(e) =>
                        updateStep(
                          index,
                          'delay_after_seconds',
                          parseInt(e.target.value) || 0
                        )
                      }
                    />
                    <p className="text-xs text-neutral-400">Seconds to wait</p>
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Prompt override (optional)</Label>
                  <Textarea
                    placeholder="Leave empty to use the AI agent's default prompt..."
                    value={step.prompt_override}
                    onChange={(e) =>
                      updateStep(index, 'prompt_override', e.target.value)
                    }
                    rows={3}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="flex justify-end gap-2">
          <Link href="/campaigns">
            <Button variant="outline">Cancel</Button>
          </Link>
          <Button
            onClick={handleCreate}
            disabled={!form.name || !form.list_id || !form.agent_id || saving}
          >
            {saving ? 'Creating...' : 'Create campaign'}
          </Button>
        </div>
      </div>
    </div>
  );
}
