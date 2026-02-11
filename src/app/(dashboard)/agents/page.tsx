'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Bot, Trash2 } from 'lucide-react';
import type { AIAgent } from '@/types/database';

export default function AgentsPage() {
  const [agents, setAgents] = useState<AIAgent[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    name: '',
    model: 'gpt-4o-mini',
    temperature: 0.7,
    system_prompt: '',
    user_prompt_template: '',
    style_rules: '',
  });

  const fetchAgents = async () => {
    const res = await fetch('/api/agents');
    const data = await res.json();
    setAgents(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchAgents();
  }, []);

  const handleCreate = async () => {
    const res = await fetch('/api/agents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setForm({
        name: '',
        model: 'gpt-4o-mini',
        temperature: 0.7,
        system_prompt: '',
        user_prompt_template: '',
        style_rules: '',
      });
      setCreateOpen(false);
      fetchAgents();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this AI agent?')) return;
    await fetch(`/api/agents?id=${id}`, { method: 'DELETE' });
    fetchAgents();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">AI Agents</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Configure AI message generators powered by OpenAI
          </p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1.5" />
              New agent
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Create AI Agent</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="space-y-2">
                <Label>Name</Label>
                <Input
                  placeholder="e.g. Sales Outreach"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Model</Label>
                  <select
                    className="w-full border border-border rounded-md px-3 py-2 text-sm"
                    value={form.model}
                    onChange={(e) => setForm({ ...form, model: e.target.value })}
                  >
                    <option value="gpt-4o-mini">gpt-4o-mini</option>
                    <option value="gpt-4o">gpt-4o</option>
                    <option value="gpt-4-turbo">gpt-4-turbo</option>
                    <option value="gpt-3.5-turbo">gpt-3.5-turbo</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Temperature ({form.temperature})</Label>
                  <input
                    type="range"
                    min="0"
                    max="2"
                    step="0.1"
                    value={form.temperature}
                    onChange={(e) =>
                      setForm({ ...form, temperature: parseFloat(e.target.value) })
                    }
                    className="w-full"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>System prompt</Label>
                <Textarea
                  placeholder="You are a professional sales representative..."
                  value={form.system_prompt}
                  onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
                  rows={4}
                />
              </div>
              <div className="space-y-2">
                <Label>User prompt template</Label>
                <Textarea
                  placeholder="Write a WhatsApp message to {{name}} about our product..."
                  value={form.user_prompt_template}
                  onChange={(e) =>
                    setForm({ ...form, user_prompt_template: e.target.value })
                  }
                  rows={4}
                />
                <p className="text-xs text-neutral-400">
                  Available variables: {'{{name}}'}, {'{{email}}'}, {'{{phone}}'}, plus any
                  custom fields from the contact list.
                </p>
              </div>
              <div className="space-y-2">
                <Label>Style rules (optional)</Label>
                <Textarea
                  placeholder="Keep messages under 200 words. Use casual tone..."
                  value={form.style_rules}
                  onChange={(e) => setForm({ ...form, style_rules: e.target.value })}
                  rows={2}
                />
              </div>
              <Button
                onClick={handleCreate}
                disabled={!form.name || !form.system_prompt || !form.user_prompt_template}
                className="w-full"
              >
                Create agent
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Separator />

      {loading ? (
        <p className="text-sm text-neutral-400 py-8 text-center">Loading...</p>
      ) : agents.length === 0 ? (
        <p className="text-sm text-neutral-400 py-8 text-center">
          No AI agents yet. Create one to start generating messages.
        </p>
      ) : (
        <div className="space-y-2">
          {agents.map((agent) => (
            <Card key={agent.id}>
              <CardContent className="flex items-center justify-between py-4">
                <Link
                  href={`/agents/${agent.id}`}
                  className="flex items-center gap-3 hover:opacity-70 transition-opacity"
                >
                  <Bot className="h-4 w-4 text-neutral-400" />
                  <div>
                    <p className="text-sm font-medium">{agent.name}</p>
                    <p className="text-xs text-neutral-400">
                      {agent.model} · temp {agent.temperature}
                    </p>
                  </div>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(agent.id)}
                  className="text-neutral-400 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
