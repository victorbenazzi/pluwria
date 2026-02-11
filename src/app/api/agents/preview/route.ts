import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { generateMessage } from '@/lib/openai';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { agent_id, contact_id, system_prompt, user_prompt_template, model, temperature, style_rules } = body;

  let systemPrompt = system_prompt;
  let userPromptTemplate = user_prompt_template;
  let agentModel = model || 'gpt-4o-mini';
  let agentTemp = temperature ?? 0.7;
  let agentStyleRules = style_rules;

  // If agent_id is provided, fetch from DB
  if (agent_id) {
    const { data: agent } = await supabase
      .from('ai_agents')
      .select('*')
      .eq('id', agent_id)
      .single();

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    systemPrompt = agent.system_prompt;
    userPromptTemplate = agent.user_prompt_template;
    agentModel = agent.model;
    agentTemp = agent.temperature;
    agentStyleRules = agent.style_rules;
  }

  if (!systemPrompt || !userPromptTemplate) {
    return NextResponse.json(
      { error: 'System prompt and user prompt template are required' },
      { status: 400 }
    );
  }

  // Build variables from contact
  let variables: Record<string, string> = {
    name: body.sample_name || 'John Doe',
    email: body.sample_email || 'john@example.com',
    phone: body.sample_phone || '+5511999999999',
  };

  if (contact_id) {
    const { data: contact } = await supabase
      .from('contacts')
      .select('*')
      .eq('id', contact_id)
      .single();

    if (contact) {
      variables = {
        name: contact.name,
        email: contact.email || '',
        phone: contact.phone,
      };

      // Fetch custom field values
      const { data: fieldValues } = await supabase
        .from('contact_field_values')
        .select('value, field_definition_id, contact_field_definitions(field_name)')
        .eq('contact_id', contact_id);

      if (fieldValues) {
        for (const fv of fieldValues) {
          const def = fv.contact_field_definitions as unknown as { field_name: string };
          if (def?.field_name) {
            variables[def.field_name] = fv.value;
          }
        }
      }
    }
  }

  // Merge any extra variables from body
  if (body.variables) {
    variables = { ...variables, ...body.variables };
  }

  try {
    const message = await generateMessage(
      systemPrompt,
      userPromptTemplate,
      variables,
      agentModel,
      agentTemp,
      agentStyleRules
    );

    return NextResponse.json({ message, variables });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Generation failed';
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
