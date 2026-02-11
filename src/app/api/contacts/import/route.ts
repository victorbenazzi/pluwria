import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { parse } from 'csv-parse/sync';

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get('file') as File;
  const listId = formData.get('list_id') as string;
  const mappingStr = formData.get('mapping') as string;

  if (!file || !listId) {
    return NextResponse.json(
      { error: 'File and list_id are required' },
      { status: 400 }
    );
  }

  const mapping: Record<string, string> = mappingStr
    ? JSON.parse(mappingStr)
    : {};

  const text = await file.text();
  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, string>[];

  if (records.length === 0) {
    return NextResponse.json({ error: 'CSV is empty' }, { status: 400 });
  }

  // Auto-detect columns if no mapping provided
  const columns = Object.keys(records[0]);
  const nameCol = mapping.name || columns.find((c) =>
    /^(name|full.?name|nome)$/i.test(c)
  ) || columns[0];
  const phoneCol = mapping.phone || columns.find((c) =>
    /^(phone|whatsapp|telefone|celular|mobile|tel)$/i.test(c)
  );
  const emailCol = mapping.email || columns.find((c) =>
    /^(email|e-?mail)$/i.test(c)
  );

  if (!phoneCol) {
    return NextResponse.json(
      {
        error: 'Could not detect phone column. Provide a mapping.',
        columns,
      },
      { status: 400 }
    );
  }

  const contacts = records
    .filter((r) => r[phoneCol]?.trim())
    .map((r) => ({
      user_id: user.id,
      list_id: listId,
      name: r[nameCol]?.trim() || 'Unknown',
      phone: r[phoneCol].trim(),
      email: emailCol ? r[emailCol]?.trim() || null : null,
    }));

  if (contacts.length === 0) {
    return NextResponse.json(
      { error: 'No valid contacts found in CSV' },
      { status: 400 }
    );
  }

  // Batch insert in chunks of 500
  const chunkSize = 500;
  let imported = 0;

  for (let i = 0; i < contacts.length; i += chunkSize) {
    const chunk = contacts.slice(i, i + chunkSize);
    const { error } = await supabase.from('contacts').insert(chunk);
    if (error) {
      return NextResponse.json(
        {
          error: `Import failed at row ${i}: ${error.message}`,
          imported,
        },
        { status: 500 }
      );
    }
    imported += chunk.length;
  }

  // Handle custom fields: any column not mapped to name/phone/email
  const customColumns = columns.filter(
    (c) => c !== nameCol && c !== phoneCol && c !== emailCol
  );

  if (customColumns.length > 0) {
    // Create field definitions for custom columns
    const fieldDefs = customColumns.map((col) => ({
      user_id: user.id,
      list_id: listId,
      field_name: col,
      field_type: 'text' as const,
      required: false,
    }));

    const { data: createdFields } = await supabase
      .from('contact_field_definitions')
      .insert(fieldDefs)
      .select();

    if (createdFields) {
      // Fetch the contacts we just inserted to get their IDs
      const { data: insertedContacts } = await supabase
        .from('contacts')
        .select('id, phone')
        .eq('list_id', listId);

      if (insertedContacts) {
        const phoneToId = new Map(
          insertedContacts.map((c) => [c.phone, c.id])
        );
        const fieldValues: Array<{
          contact_id: string;
          field_definition_id: string;
          value: string;
        }> = [];

        for (const record of records) {
          const contactId = phoneToId.get(record[phoneCol]?.trim());
          if (!contactId) continue;

          for (const field of createdFields) {
            const value = record[field.field_name]?.trim() || '';
            if (value) {
              fieldValues.push({
                contact_id: contactId,
                field_definition_id: field.id,
                value,
              });
            }
          }
        }

        // Batch insert field values
        for (let i = 0; i < fieldValues.length; i += chunkSize) {
          const chunk = fieldValues.slice(i, i + chunkSize);
          await supabase.from('contact_field_values').insert(chunk);
        }
      }
    }
  }

  return NextResponse.json({
    imported,
    total: contacts.length,
    customFields: customColumns,
  });
}
