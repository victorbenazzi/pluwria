export interface WhatsAppAccount {
  id: string;
  user_id: string;
  provider: string;
  session_data: Record<string, unknown> | null;
  connected: boolean;
  phone_number: string | null;
  created_at: string;
  updated_at: string;
}

export interface ContactList {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  contact_count: number;
  created_at: string;
  updated_at: string;
}

export interface Contact {
  id: string;
  user_id: string;
  list_id: string;
  name: string;
  email: string | null;
  phone: string;
  created_at: string;
  updated_at: string;
}

export interface ContactFieldDefinition {
  id: string;
  user_id: string;
  list_id: string;
  field_name: string;
  field_type: 'text' | 'number' | 'date' | 'boolean';
  required: boolean;
  created_at: string;
}

export interface ContactFieldValue {
  id: string;
  contact_id: string;
  field_definition_id: string;
  value: string;
  created_at: string;
}

export interface AIAgent {
  id: string;
  user_id: string;
  name: string;
  model: string;
  temperature: number;
  system_prompt: string;
  user_prompt_template: string;
  style_rules: string | null;
  created_at: string;
  updated_at: string;
}

export interface Campaign {
  id: string;
  user_id: string;
  name: string;
  list_id: string;
  agent_id: string;
  status: 'draft' | 'running' | 'paused' | 'completed' | 'failed';
  base_delay_seconds: number;
  jitter_min_seconds: number;
  jitter_max_seconds: number;
  max_per_minute: number;
  max_per_hour: number;
  sending_hours_start: string;
  sending_hours_end: string;
  sending_timezone: string;
  total_contacts: number;
  sent_count: number;
  failed_count: number;
  created_at: string;
  updated_at: string;
}

export interface CampaignStep {
  id: string;
  user_id: string;
  campaign_id: string;
  step_order: number;
  delay_after_seconds: number;
  prompt_override: string | null;
  created_at: string;
}

export interface MessageJob {
  id: string;
  user_id: string;
  campaign_id: string;
  step_id: string;
  contact_id: string;
  status: 'pending' | 'processing' | 'sent' | 'failed' | 'skipped';
  queue_job_id: string | null;
  attempts: number;
  max_attempts: number;
  scheduled_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MessageLog {
  id: string;
  user_id: string;
  job_id: string;
  campaign_id: string;
  contact_id: string;
  contact_phone: string;
  contact_name: string;
  message_text: string | null;
  status: 'sent' | 'failed' | 'skipped';
  error_message: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface OptOut {
  id: string;
  user_id: string;
  phone: string;
  reason: string | null;
  created_at: string;
}
