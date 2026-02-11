import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { campaignSchema } from '@/lib/validators';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('campaigns')
    .select('*, contact_lists(name, contact_count), ai_agents(name)')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const parsed = campaignSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  // Get contact count
  const { data: list } = await supabase
    .from('contact_lists')
    .select('contact_count')
    .eq('id', parsed.data.list_id)
    .single();

  const { data: campaign, error } = await supabase
    .from('campaigns')
    .insert({
      ...parsed.data,
      user_id: user.id,
      total_contacts: list?.contact_count || 0,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Create default first step if steps are provided
  if (body.steps && Array.isArray(body.steps)) {
    const steps = body.steps.map(
      (s: { step_order: number; delay_after_seconds: number; prompt_override?: string }, i: number) => ({
        user_id: user.id,
        campaign_id: campaign.id,
        step_order: s.step_order || i + 1,
        delay_after_seconds: s.delay_after_seconds || 86400,
        prompt_override: s.prompt_override || null,
      })
    );

    await supabase.from('campaign_steps').insert(steps);
  } else {
    // Create a default step
    await supabase.from('campaign_steps').insert({
      user_id: user.id,
      campaign_id: campaign.id,
      step_order: 1,
      delay_after_seconds: 0,
      prompt_override: null,
    });
  }

  return NextResponse.json(campaign);
}
