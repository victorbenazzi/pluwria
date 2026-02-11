'use client';

import { useEffect, useState, use } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Trash2, ArrowLeft, Settings } from 'lucide-react';
import Link from 'next/link';
import type { Contact, ContactFieldDefinition } from '@/types/database';
import { createClient } from '@/lib/supabase/client';

export default function ContactListDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: listId } = use(params);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [listName, setListName] = useState('');
  const [fields, setFields] = useState<ContactFieldDefinition[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [fieldOpen, setFieldOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState('text');

  const fetchContacts = async () => {
    const res = await fetch(`/api/contacts?list_id=${listId}`);
    const data = await res.json();
    setContacts(data);
    setLoading(false);
  };

  const fetchListInfo = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('contact_lists')
      .select('name')
      .eq('id', listId)
      .single();
    if (data) setListName(data.name);
  };

  const fetchFields = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('contact_field_definitions')
      .select('*')
      .eq('list_id', listId)
      .order('created_at');
    if (data) setFields(data);
  };

  useEffect(() => {
    fetchContacts();
    fetchListInfo();
    fetchFields();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listId]);

  const handleAddContact = async () => {
    const res = await fetch('/api/contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'contact',
        list_id: listId,
        name,
        email,
        phone,
      }),
    });
    if (res.ok) {
      setName('');
      setEmail('');
      setPhone('');
      setAddOpen(false);
      fetchContacts();
    }
  };

  const handleDeleteContact = async (id: string) => {
    await fetch(`/api/contacts?id=${id}&type=contact`, { method: 'DELETE' });
    fetchContacts();
  };

  const handleAddField = async () => {
    if (!newFieldName) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('contact_field_definitions').insert({
      user_id: user.id,
      list_id: listId,
      field_name: newFieldName,
      field_type: newFieldType,
      required: false,
    });
    setNewFieldName('');
    setNewFieldType('text');
    setFieldOpen(false);
    fetchFields();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/contacts">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">
              {listName || 'Contact List'}
            </h1>
            <p className="text-sm text-neutral-500 mt-0.5">
              {contacts.length} contacts
              {fields.length > 0 && ` · ${fields.length} custom fields`}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Dialog open={fieldOpen} onOpenChange={setFieldOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Settings className="h-4 w-4 mr-1.5" />
                Fields
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Custom fields</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                {fields.length > 0 && (
                  <div className="space-y-2">
                    {fields.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between text-sm p-2 border border-border rounded-md"
                      >
                        <span>{f.field_name}</span>
                        <span className="text-neutral-400 text-xs">{f.field_type}</span>
                      </div>
                    ))}
                  </div>
                )}
                <Separator />
                <div className="space-y-2">
                  <Label>Field name</Label>
                  <Input
                    placeholder="e.g. company"
                    value={newFieldName}
                    onChange={(e) => setNewFieldName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Type</Label>
                  <select
                    className="w-full border border-border rounded-md px-3 py-2 text-sm"
                    value={newFieldType}
                    onChange={(e) => setNewFieldType(e.target.value)}
                  >
                    <option value="text">Text</option>
                    <option value="number">Number</option>
                    <option value="date">Date</option>
                    <option value="boolean">Boolean</option>
                  </select>
                </div>
                <Button onClick={handleAddField} disabled={!newFieldName} className="w-full">
                  Add field
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm">
                <Plus className="h-4 w-4 mr-1.5" />
                Add contact
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add contact</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input
                    placeholder="John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Phone / WhatsApp</Label>
                  <Input
                    placeholder="+5511999999999"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Email (optional)</Label>
                  <Input
                    placeholder="john@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <Button
                  onClick={handleAddContact}
                  disabled={!name || !phone}
                  className="w-full"
                >
                  Add contact
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <Separator />

      {loading ? (
        <p className="text-sm text-neutral-400 py-8 text-center">Loading...</p>
      ) : contacts.length === 0 ? (
        <p className="text-sm text-neutral-400 py-8 text-center">
          No contacts yet. Add contacts manually or import a CSV.
        </p>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contacts.map((contact) => (
                  <TableRow key={contact.id}>
                    <TableCell className="font-medium">{contact.name}</TableCell>
                    <TableCell className="font-mono text-sm">
                      {contact.phone}
                    </TableCell>
                    <TableCell className="text-neutral-500">
                      {contact.email || '—'}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteContact(contact.id)}
                        className="text-neutral-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
