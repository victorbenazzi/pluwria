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
import { Plus, Users, Upload, Trash2 } from 'lucide-react';
import type { ContactList } from '@/types/database';

export default function ContactListsPage() {
  const [lists, setLists] = useState<ContactList[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [importListId, setImportListId] = useState('');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<string | null>(null);

  const fetchLists = async () => {
    const res = await fetch('/api/contacts');
    const data = await res.json();
    setLists(data);
    setLoading(false);
  };

  useEffect(() => {
    fetchLists();
  }, []);

  const handleCreate = async () => {
    const res = await fetch('/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'list', name, description }),
    });
    if (res.ok) {
      setName('');
      setDescription('');
      setCreateOpen(false);
      fetchLists();
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this list and all its contacts?')) return;
    await fetch(`/api/contacts?id=${id}&type=list`, { method: 'DELETE' });
    fetchLists();
  };

  const handleImport = async () => {
    if (!importFile || !importListId) return;
    setImportResult(null);

    const formData = new FormData();
    formData.append('file', importFile);
    formData.append('list_id', importListId);

    const res = await fetch('/api/contacts/import', {
      method: 'POST',
      body: formData,
    });
    const data = await res.json();

    if (res.ok) {
      setImportResult(`Imported ${data.imported} contacts.${data.customFields?.length ? ` Custom fields: ${data.customFields.join(', ')}` : ''}`);
      setImportFile(null);
      fetchLists();
    } else {
      setImportResult(`Error: ${data.error}`);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Contact Lists</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Manage your contacts and import from CSV
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={importOpen} onOpenChange={setImportOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Upload className="h-4 w-4 mr-1.5" />
                Import CSV
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Import contacts from CSV</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Select list</Label>
                  <select
                    className="w-full border border-border rounded-md px-3 py-2 text-sm"
                    value={importListId}
                    onChange={(e) => setImportListId(e.target.value)}
                  >
                    <option value="">Select a list...</option>
                    {lists.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>CSV file</Label>
                  <Input
                    type="file"
                    accept=".csv"
                    onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  />
                  <p className="text-xs text-neutral-400">
                    CSV should have headers. Phone column auto-detected (phone, whatsapp, mobile, etc).
                    Any extra columns become custom fields.
                  </p>
                </div>
                {importResult && (
                  <p className="text-sm text-neutral-600 bg-neutral-50 p-3 rounded-md">
                    {importResult}
                  </p>
                )}
                <Button
                  onClick={handleImport}
                  disabled={!importFile || !importListId}
                  className="w-full"
                >
                  Import
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-1.5" />
                New list
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create contact list</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    placeholder="e.g. Leads Q1 2025"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Description (optional)</Label>
                  <Textarea
                    placeholder="A brief description..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                  />
                </div>
                <Button onClick={handleCreate} disabled={!name} className="w-full">
                  Create list
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Separator />

      {loading ? (
        <p className="text-sm text-neutral-400 py-8 text-center">Loading...</p>
      ) : lists.length === 0 ? (
        <p className="text-sm text-neutral-400 py-8 text-center">
          No contact lists yet. Create one to get started.
        </p>
      ) : (
        <div className="space-y-2">
          {lists.map((list) => (
            <Card key={list.id}>
              <CardContent className="flex items-center justify-between py-4">
                <Link
                  href={`/contacts/${list.id}`}
                  className="flex items-center gap-3 hover:opacity-70 transition-opacity"
                >
                  <Users className="h-4 w-4 text-neutral-400" />
                  <div>
                    <p className="text-sm font-medium">{list.name}</p>
                    <p className="text-xs text-neutral-400">
                      {list.contact_count} contacts
                      {list.description && ` · ${list.description}`}
                    </p>
                  </div>
                </Link>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDelete(list.id)}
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
