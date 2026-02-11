'use client';

import { useEffect, useState } from 'react';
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Plus, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { OptOut } from '@/types/database';

export default function OptOutsPage() {
  const [optOuts, setOptOuts] = useState<OptOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [addOpen, setAddOpen] = useState(false);
  const [phone, setPhone] = useState('');
  const [reason, setReason] = useState('');

  const fetchOptOuts = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('opt_outs')
      .select('*')
      .order('created_at', { ascending: false });
    setOptOuts(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchOptOuts();
  }, []);

  const handleAdd = async () => {
    if (!phone) return;
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await supabase.from('opt_outs').insert({
      user_id: user.id,
      phone,
      reason: reason || null,
    });
    setPhone('');
    setReason('');
    setAddOpen(false);
    fetchOptOuts();
  };

  const handleDelete = async (id: string) => {
    const supabase = createClient();
    await supabase.from('opt_outs').delete().eq('id', id);
    fetchOptOuts();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Opt-out List</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Phones on this list will be skipped in all campaigns
          </p>
        </div>
        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-1.5" />
              Add number
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add to opt-out list</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Phone number</Label>
                <Input
                  placeholder="+5511999999999"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Reason (optional)</Label>
                <Textarea
                  placeholder="e.g. User requested removal"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={2}
                />
              </div>
              <Button onClick={handleAdd} disabled={!phone} className="w-full">
                Add to opt-out list
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Separator />

      {loading ? (
        <p className="text-sm text-neutral-400 py-8 text-center">Loading...</p>
      ) : optOuts.length === 0 ? (
        <p className="text-sm text-neutral-400 py-8 text-center">
          No opt-outs yet. Numbers added here will be suppressed in all campaigns.
        </p>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Phone</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Added</TableHead>
                  <TableHead className="w-10"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {optOuts.map((optOut) => (
                  <TableRow key={optOut.id}>
                    <TableCell className="font-mono text-sm">
                      {optOut.phone}
                    </TableCell>
                    <TableCell className="text-neutral-500 text-sm">
                      {optOut.reason || '—'}
                    </TableCell>
                    <TableCell className="text-neutral-400 text-xs">
                      {new Date(optOut.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(optOut.id)}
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
