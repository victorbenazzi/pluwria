'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import type { AIAgent, ContactList, Contact } from '@/types/database';
import { createClient } from '@/lib/supabase/client';

export default function AgentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: agentId } = use(params);
  const router = useRouter();
  const [agent, setAgent] = useState<AIAgent | null>(null);
  const [form, setForm] = useState({
    name: '',
    model: 'gpt-4o-mini',
    temperature: 0.7,
    system_prompt: '',
    user_prompt_template: '',
    style_rules: '',
  });
  const [saving, setSaving] = useState(false);
  const [lists, setLists] = useState<ContactList[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selectedList, setSelectedList] = useState('');
  const [selectedContact, setSelectedContact] = useState('');
  const [preview, setPreview] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [previewVars, setPreviewVars] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetchAgent = async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('ai_agents')
        .select('*')
        .eq('id', agentId)
        .single();
      if (data) {
        setAgent(data);
        setForm({
          name: data.name,
          model: data.model,
          temperature: data.temperature,
          system_prompt: data.system_prompt,
          user_prompt_template: data.user_prompt_template,
          style_rules: data.style_rules || '',
        });
      }
    };

    const fetchLists = async () => {
      const res = await fetch('/api/contacts');
      const data = await res.json();
      setLists(data);
    };

    fetchAgent();
    fetchLists();
  }, [agentId]);

  useEffect(() => {
    if (!selectedList) return;
    const fetchContacts = async () => {
      const res = await fetch(`/api/contacts?list_id=${selectedList}`);
      const data = await res.json();
      setContacts(data);
    };
    fetchContacts();
  }, [selectedList]);

  const handleSave = async () => {
    setSaving(true);
    const res = await fetch('/api/agents', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: agentId, ...form }),
    });
    if (res.ok) {
      const data = await res.json();
      setAgent(data);
    }
    setSaving(false);
  };

  const handlePreview = async () => {
    setPreviewing(true);
    setPreview('');

    const body: Record<string, unknown> = {
      system_prompt: form.system_prompt,
      user_prompt_template: form.user_prompt_template,
      model: form.model,
      temperature: form.temperature,
      style_rules: form.style_rules || undefined,
    };

    if (selectedContact) {
      body.contact_id = selectedContact;
    }

    const res = await fetch('/api/agents/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();

    if (res.ok) {
      setPreview(data.message);
      setPreviewVars(data.variables || {});
    } else {
      setPreview(`Error: ${data.error}`);
    }
    setPreviewing(false);
  };

  if (!agent) {
    return <p className="text-sm text-neutral-400 py-8 text-center">Loading...</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/agents">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{agent.name}</h1>
          <p className="text-sm text-neutral-500 mt-0.5">
            {agent.model} · temperature {agent.temperature}
          </p>
        </div>
      </div>

      <Separator />

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Name</Label>
              <Input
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
                  className="w-full mt-2"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>System prompt</Label>
              <Textarea
                value={form.system_prompt}
                onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label>User prompt template</Label>
              <Textarea
                value={form.user_prompt_template}
                onChange={(e) =>
                  setForm({ ...form, user_prompt_template: e.target.value })
                }
                rows={4}
              />
              <p className="text-xs text-neutral-400">
                Use {'{{name}}'}, {'{{email}}'}, {'{{phone}}'}, or any custom field name.
              </p>
            </div>
            <div className="space-y-2">
              <Label>Style rules (optional)</Label>
              <Textarea
                value={form.style_rules}
                onChange={(e) => setForm({ ...form, style_rules: e.target.value })}
                rows={2}
              />
            </div>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Saving...' : 'Save changes'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium">Preview</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Select a list</Label>
                <select
                  className="w-full border border-border rounded-md px-3 py-2 text-sm"
                  value={selectedList}
                  onChange={(e) => {
                    setSelectedList(e.target.value);
                    setSelectedContact('');
                  }}
                >
                  <option value="">Select list...</option>
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>Select a contact</Label>
                <select
                  className="w-full border border-border rounded-md px-3 py-2 text-sm"
                  value={selectedContact}
                  onChange={(e) => setSelectedContact(e.target.value)}
                  disabled={!selectedList}
                >
                  <option value="">Sample contact</option>
                  {contacts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <Button onClick={handlePreview} disabled={previewing} variant="outline">
              {previewing ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating...
                </span>
              ) : (
                'Generate preview'
              )}
            </Button>

            {preview && (
              <div className="space-y-3">
                {Object.keys(previewVars).length > 0 && (
                  <div className="text-xs text-neutral-400">
                    Variables: {Object.entries(previewVars).map(([k, v]) => `${k}="${v}"`).join(', ')}
                  </div>
                )}
                <div className="bg-neutral-50 border border-border rounded-lg p-4 text-sm whitespace-pre-wrap">
                  {preview}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
