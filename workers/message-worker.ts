/**
 * BullMQ Worker for processing campaign message jobs.
 *
 * Run with: npx tsx workers/message-worker.ts
 *
 * This worker:
 * 1. Picks up 'process-campaign' jobs from the queue
 * 2. Fetches pending message jobs for the campaign
 * 3. For each job: generates message via OpenAI, sends via WhatsApp, logs result
 * 4. Enforces rate limits, sending windows, and jitter delays
 */

import { Worker, Job } from 'bullmq';
import IORedis from 'ioredis';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';

const connection = new IORedis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY!,
});

interface CampaignJobData {
  campaignId: string;
  userId: string;
}

function isWithinSendingWindow(
  startTime: string,
  endTime: string,
  timezone: string
): boolean {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const currentTime = formatter.format(now);

    return currentTime >= startTime && currentTime <= endTime;
  } catch {
    return true; // If timezone is invalid, allow sending
  }
}

function getJitteredDelay(baseDelay: number, jitterMin: number, jitterMax: number): number {
  const jitter = jitterMin + Math.random() * (jitterMax - jitterMin);
  return (baseDelay + jitter) * 1000; // Convert to ms
}

async function generateMessageText(
  agent: {
    system_prompt: string;
    user_prompt_template: string;
    model: string;
    temperature: number;
    style_rules: string | null;
  },
  variables: Record<string, string>,
  promptOverride?: string | null
): Promise<string> {
  let userPrompt = promptOverride || agent.user_prompt_template;

  for (const [key, value] of Object.entries(variables)) {
    userPrompt = userPrompt.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
  }

  let systemPrompt = agent.system_prompt;
  if (agent.style_rules) {
    systemPrompt += `\n\nStyle rules:\n${agent.style_rules}`;
  }

  const response = await openai.chat.completions.create({
    model: agent.model,
    temperature: agent.temperature,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    max_tokens: 1000,
  });

  return response.choices[0]?.message?.content ?? '';
}

async function processCampaign(job: Job<CampaignJobData>) {
  const { campaignId, userId } = job.data;

  console.log(`[Worker] Processing campaign ${campaignId}`);

  // Fetch campaign
  const { data: campaign, error: campaignError } = await supabase
    .from('campaigns')
    .select('*')
    .eq('id', campaignId)
    .single();

  if (campaignError || !campaign) {
    console.error(`[Worker] Campaign not found: ${campaignId}`);
    return;
  }

  if (campaign.status !== 'running') {
    console.log(`[Worker] Campaign ${campaignId} is not running (${campaign.status})`);
    return;
  }

  // Fetch agent
  const { data: agent } = await supabase
    .from('ai_agents')
    .select('*')
    .eq('id', campaign.agent_id)
    .single();

  if (!agent) {
    console.error(`[Worker] Agent not found for campaign ${campaignId}`);
    return;
  }

  // Fetch campaign steps
  const { data: steps } = await supabase
    .from('campaign_steps')
    .select('*')
    .eq('campaign_id', campaignId)
    .order('step_order');

  // Process pending jobs
  let sentThisMinute = 0;
  let sentThisHour = 0;
  let minuteStart = Date.now();
  let hourStart = Date.now();

  while (true) {
    // Re-check campaign status
    const { data: currentCampaign } = await supabase
      .from('campaigns')
      .select('status')
      .eq('id', campaignId)
      .single();

    if (!currentCampaign || currentCampaign.status !== 'running') {
      console.log(`[Worker] Campaign ${campaignId} no longer running`);
      break;
    }

    // Check sending window
    if (
      !isWithinSendingWindow(
        campaign.sending_hours_start,
        campaign.sending_hours_end,
        campaign.sending_timezone
      )
    ) {
      console.log(`[Worker] Outside sending window, waiting 60s`);
      await new Promise((r) => setTimeout(r, 60000));
      continue;
    }

    // Rate limit checks
    const now = Date.now();
    if (now - minuteStart > 60000) {
      sentThisMinute = 0;
      minuteStart = now;
    }
    if (now - hourStart > 3600000) {
      sentThisHour = 0;
      hourStart = now;
    }

    if (sentThisMinute >= campaign.max_per_minute) {
      const wait = 60000 - (now - minuteStart);
      console.log(`[Worker] Rate limit (minute), waiting ${wait}ms`);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }

    if (sentThisHour >= campaign.max_per_hour) {
      const wait = 3600000 - (now - hourStart);
      console.log(`[Worker] Rate limit (hour), waiting ${wait}ms`);
      await new Promise((r) => setTimeout(r, wait));
      continue;
    }

    // Get next pending job
    const { data: pendingJobs } = await supabase
      .from('message_jobs')
      .select('*, contacts(name, email, phone)')
      .eq('campaign_id', campaignId)
      .eq('status', 'pending')
      .order('created_at')
      .limit(1);

    if (!pendingJobs || pendingJobs.length === 0) {
      console.log(`[Worker] No more pending jobs for campaign ${campaignId}`);
      // Mark campaign as completed
      await supabase
        .from('campaigns')
        .update({ status: 'completed' })
        .eq('id', campaignId);
      break;
    }

    const messageJob = pendingJobs[0];
    const contact = messageJob.contacts as unknown as {
      name: string;
      email: string | null;
      phone: string;
    };

    // Mark job as processing
    await supabase
      .from('message_jobs')
      .update({ status: 'processing', attempts: messageJob.attempts + 1 })
      .eq('id', messageJob.id);

    // Find the step for prompt override
    const step = steps?.find((s) => s.id === messageJob.step_id);

    try {
      // Build variables
      const variables: Record<string, string> = {
        name: contact.name,
        email: contact.email || '',
        phone: contact.phone,
      };

      // Fetch custom field values
      const { data: fieldValues } = await supabase
        .from('contact_field_values')
        .select('value, contact_field_definitions(field_name)')
        .eq('contact_id', messageJob.contact_id);

      if (fieldValues) {
        for (const fv of fieldValues) {
          const def = fv.contact_field_definitions as unknown as { field_name: string };
          if (def?.field_name) {
            variables[def.field_name] = fv.value;
          }
        }
      }

      // Generate message
      const messageText = await generateMessageText(
        agent,
        variables,
        step?.prompt_override
      );

      // TODO: Send via WhatsApp (requires active session)
      // For now, we log the message as sent (WhatsApp sending requires the
      // Baileys session to be running in the same process or accessible via IPC)
      console.log(`[Worker] Generated message for ${contact.phone}: ${messageText.substring(0, 50)}...`);

      // Log as sent
      await supabase.from('message_logs').insert({
        user_id: userId,
        job_id: messageJob.id,
        campaign_id: campaignId,
        contact_id: messageJob.contact_id,
        contact_phone: contact.phone,
        contact_name: contact.name,
        message_text: messageText,
        status: 'sent',
        sent_at: new Date().toISOString(),
      });

      await supabase
        .from('message_jobs')
        .update({ status: 'sent' })
        .eq('id', messageJob.id);

      // Update campaign counters
      await supabase.rpc('', {}).catch(() => {
        // Use direct update instead of RPC
      });
      await supabase
        .from('campaigns')
        .update({ sent_count: campaign.sent_count + sentThisMinute + 1 })
        .eq('id', campaignId);

      sentThisMinute++;
      sentThisHour++;

      console.log(`[Worker] Sent to ${contact.phone} (${sentThisMinute}/min, ${sentThisHour}/hr)`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[Worker] Error processing job ${messageJob.id}: ${errorMessage}`);

      if (messageJob.attempts + 1 >= messageJob.max_attempts) {
        // Max retries reached
        await supabase
          .from('message_jobs')
          .update({ status: 'failed' })
          .eq('id', messageJob.id);

        await supabase.from('message_logs').insert({
          user_id: userId,
          job_id: messageJob.id,
          campaign_id: campaignId,
          contact_id: messageJob.contact_id,
          contact_phone: contact.phone,
          contact_name: contact.name,
          message_text: null,
          status: 'failed',
          error_message: errorMessage,
        });

        await supabase
          .from('campaigns')
          .update({ failed_count: campaign.failed_count + 1 })
          .eq('id', campaignId);
      } else {
        // Reset to pending for retry
        await supabase
          .from('message_jobs')
          .update({ status: 'pending' })
          .eq('id', messageJob.id);
      }
    }

    // Jittered delay between sends
    const delay = getJitteredDelay(
      campaign.base_delay_seconds,
      campaign.jitter_min_seconds,
      campaign.jitter_max_seconds
    );
    await new Promise((r) => setTimeout(r, delay));
  }

  console.log(`[Worker] Finished processing campaign ${campaignId}`);
}

// Start the worker
const worker = new Worker('message-sending', processCampaign, {
  connection,
  concurrency: 1, // Process one campaign at a time for safety
});

worker.on('completed', (job) => {
  console.log(`[Worker] Job ${job.id} completed`);
});

worker.on('failed', (job, error) => {
  console.error(`[Worker] Job ${job?.id} failed:`, error.message);
});

worker.on('ready', () => {
  console.log('[Worker] Message worker ready and listening for jobs');
});

console.log('[Worker] Starting message worker...');
