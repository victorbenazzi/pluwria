import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  const { data: campaign, error } = await supabase
    .from('campaigns')
    .select('*, contact_lists(name, contact_count), ai_agents(name, model)')
    .eq('id', id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 404 });
  }

  const { data: steps } = await supabase
    .from('campaign_steps')
    .select('*')
    .eq('campaign_id', id)
    .order('step_order');

  const { data: logs } = await supabase
    .from('message_logs')
    .select('*')
    .eq('campaign_id', id)
    .order('created_at', { ascending: false })
    .limit(100);

  const { data: jobs } = await supabase
    .from('message_jobs')
    .select('status')
    .eq('campaign_id', id);

  const jobStats = {
    pending: 0,
    processing: 0,
    sent: 0,
    failed: 0,
    skipped: 0,
  };

  jobs?.forEach((j) => {
    jobStats[j.status as keyof typeof jobStats]++;
  });

  return NextResponse.json({ campaign, steps, logs, jobStats });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json();
  const { action } = body;

  if (action === 'start') {
    // Verify campaign exists and is in draft/paused state
    const { data: campaign } = await supabase
      .from('campaigns')
      .select('*, campaign_steps(*)')
      .eq('id', id)
      .single();

    if (!campaign) {
      return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    }

    if (!['draft', 'paused'].includes(campaign.status)) {
      return NextResponse.json(
        { error: 'Campaign must be in draft or paused state' },
        { status: 400 }
      );
    }

    // Fetch all contacts in the list
    const { data: contacts } = await supabase
      .from('contacts')
      .select('id')
      .eq('list_id', campaign.list_id);

    if (!contacts || contacts.length === 0) {
      return NextResponse.json(
        { error: 'No contacts in the selected list' },
        { status: 400 }
      );
    }

    // Check opt-outs
    const { data: optOuts } = await supabase
      .from('opt_outs')
      .select('phone');

    const optOutPhones = new Set(optOuts?.map((o) => o.phone) || []);

    // Create message jobs for each contact + step
    const steps = campaign.campaign_steps || [];
    if (steps.length === 0) {
      return NextResponse.json(
        { error: 'Campaign has no steps' },
        { status: 400 }
      );
    }

    // Get contacts with phone numbers for opt-out check
    const { data: fullContacts } = await supabase
      .from('contacts')
      .select('id, phone')
      .eq('list_id', campaign.list_id);

    const jobsToCreate = [];
    for (const step of steps) {
      for (const contact of fullContacts || []) {
        const isOptedOut = optOutPhones.has(contact.phone);
        jobsToCreate.push({
          user_id: user.id,
          campaign_id: id,
          step_id: step.id,
          contact_id: contact.id,
          status: isOptedOut ? 'skipped' : 'pending',
        });
      }
    }

    // Batch insert jobs
    const chunkSize = 500;
    for (let i = 0; i < jobsToCreate.length; i += chunkSize) {
      const chunk = jobsToCreate.slice(i, i + chunkSize);
      await supabase.from('message_jobs').insert(chunk);
    }

    // Update campaign status
    await supabase
      .from('campaigns')
      .update({
        status: 'running',
        total_contacts: fullContacts?.length || 0,
      })
      .eq('id', id);

    // Queue the jobs via BullMQ
    try {
      const { messageQueue } = await import('@/lib/queue');
      await messageQueue.add('process-campaign', {
        campaignId: id,
        userId: user.id,
      });
    } catch {
      // Queue might not be available in dev without Redis
      console.warn('BullMQ not available - jobs will need manual processing');
    }

    return NextResponse.json({ status: 'running', jobsCreated: jobsToCreate.length });
  }

  if (action === 'pause') {
    await supabase.from('campaigns').update({ status: 'paused' }).eq('id', id);
    return NextResponse.json({ status: 'paused' });
  }

  if (action === 'resume') {
    await supabase.from('campaigns').update({ status: 'running' }).eq('id', id);

    try {
      const { messageQueue } = await import('@/lib/queue');
      await messageQueue.add('process-campaign', {
        campaignId: id,
        userId: user.id,
      });
    } catch {
      console.warn('BullMQ not available');
    }

    return NextResponse.json({ status: 'running' });
  }

  if (action === 'stop') {
    await supabase.from('campaigns').update({ status: 'completed' }).eq('id', id);
    // Mark remaining pending jobs as skipped
    await supabase
      .from('message_jobs')
      .update({ status: 'skipped' })
      .eq('campaign_id', id)
      .eq('status', 'pending');

    return NextResponse.json({ status: 'completed' });
  }

  return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
}
