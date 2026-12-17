-- Preserve one WhatsApp send per message block and apply waits between blocks.
-- Apply this script to the BOTMG Supabase project (vqwracwxmxabyifmawkz).
do $$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.botmg_process_waha_event(text,jsonb)'::regprocedure);

  v_old := '  v_reply text := '''';';
  v_new := v_old || E'\n  v_messages jsonb := ''[]''::jsonb;';
  if position(v_old in v_def)=0 then raise exception 'Declaração v_reply não encontrada'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '    if v_piece<>'''' then v_reply := concat_ws(chr(10)||chr(10),nullif(v_reply,''''),v_piece); end if;';
  v_new := '    if v_piece<>'''' then' || E'\n' ||
           '      v_messages := v_messages || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(' || E'\n' ||
           '        ''text'',v_piece,' || E'\n' ||
           '        ''imageData'',v_reply_image_data,' || E'\n' ||
           '        ''delaySeconds'',v_delay_seconds' || E'\n' ||
           '      )));' || E'\n' ||
           '      v_delay_seconds := 0;' || E'\n' ||
           '      v_reply_image_data := null;' || E'\n' ||
           '    end if;';
  if position(v_old in v_def)=0 then raise exception 'Acúmulo de texto não encontrado'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  if v_reply='''' then' || E'\n' ||
           '    return jsonb_build_object(''accepted'',true,''stored'',true,''reply'',null);' || E'\n' ||
           '  end if;';
  v_new := '  if jsonb_array_length(v_messages)=0 then' || E'\n' ||
           '    return jsonb_build_object(''accepted'',true,''stored'',true,''reply'',null);' || E'\n' ||
           '  end if;';
  if position(v_old in v_def)=0 then raise exception 'Verificação final de resposta não encontrada'; end if;
  v_def := replace(v_def,v_old,v_new);

  v_old := '  return jsonb_build_object(''accepted'',true,''stored'',true,''reply'',jsonb_build_object(' || E'\n' ||
           '    ''chatId'',v_chat_id,''text'',v_reply,''imageData'',v_reply_image_data,''delaySeconds'',v_delay_seconds,''messageId'',v_payload->>''id''' || E'\n' ||
           '  ));';
  v_new := '  return jsonb_build_object(''accepted'',true,''stored'',true,''reply'',jsonb_build_object(' || E'\n' ||
           '    ''chatId'',v_chat_id,''messages'',v_messages,''messageId'',v_payload->>''id''' || E'\n' ||
           '  ));';
  if position(v_old in v_def)=0 then raise exception 'Retorno final da resposta não encontrado'; end if;
  v_def := replace(v_def,v_old,v_new);

  execute v_def;
end $$;
