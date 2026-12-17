-- Keep "Copiar texto" blocks inside the ordered flow message sequence.
-- The copy action is delivered as a separate WhatsApp copy-button message.
do $$
declare
  v_def text;
  v_old text;
  v_new text;
begin
  v_def := pg_get_functiondef('public.botmg_process_waha_event(text,jsonb)'::regprocedure);

  v_old := $old$    if coalesce(v_current_block->>'type','') = 'Copiar texto' then
      v_copy_code := coalesce(nullif(v_current_block->>'copyCode',''), nullif(v_current_block->>'body',''));
      v_copy_title := coalesce(nullif(btrim(v_current_block->>'title'),''),'Copiar texto');
      v_copy_description := nullif(v_current_block->>'copyDescription','');
      v_copy_button_text := coalesce(nullif(v_current_block->>'copyButtonText',''),'Copiar');
      if v_copy_code is null then
        v_reply := 'Configure o texto ou código que será copiado neste bloco.';
        update public.botmg_conversations set flow_id=null,current_block_id=null,flow_state=jsonb_build_object('completed_flow',v_flow_key) where id=v_conversation_id;
        return jsonb_build_object('accepted',true,'stored',true,'reply',jsonb_build_object(
          'chatId',v_chat_id,'text',v_reply,'delaySeconds',v_delay_seconds,'messageId',v_payload->>'id'
        ));
      end if;
      v_reply := concat_ws(chr(10)||chr(10), v_copy_title, v_copy_description);
      update public.botmg_conversations set flow_id=null,current_block_id=null,flow_state=jsonb_build_object('completed_flow',v_flow_key) where id=v_conversation_id;
      return jsonb_build_object('accepted',true,'stored',true,'reply',jsonb_build_object(
        'chatId',v_chat_id,
        'text',v_reply,
        'copyButton',jsonb_build_object(
          'title',v_copy_title,
          'description',coalesce(v_copy_description,''),
          'code',v_copy_code,
          'buttonText',v_copy_button_text
        ),
        'delaySeconds',v_delay_seconds,
        'messageId',v_payload->>'id'
      ));
    end if;$old$;

  v_new := $new$    if coalesce(v_current_block->>'type','') = 'Copiar texto' then
      v_copy_code := coalesce(nullif(v_current_block->>'copyCode',''), nullif(v_current_block->>'body',''));
      v_copy_title := coalesce(nullif(btrim(v_current_block->>'title'),''),'Copiar texto');
      v_copy_description := nullif(v_current_block->>'copyDescription','');
      v_copy_button_text := coalesce(nullif(v_current_block->>'copyButtonText',''),'Copiar');
      if v_copy_code is null then
        v_messages := v_messages || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object(
          'text','Configure o texto ou código que será copiado neste bloco.',
          'delaySeconds',v_delay_seconds
        )));
      else
        v_messages := v_messages || jsonb_build_array(jsonb_build_object(
          'text',concat_ws(chr(10)||chr(10), v_copy_title, v_copy_description),
          'copyButton',jsonb_build_object(
            'title',v_copy_title,
            'description',coalesce(v_copy_description,''),
            'code',v_copy_code,
            'buttonText',v_copy_button_text
          ),
          'delaySeconds',v_delay_seconds
        ));
      end if;
      v_delay_seconds := 0;
    end if;$new$;

  if position(v_old in v_def)=0 then
    raise exception 'Bloco Copiar texto antigo não encontrado; nenhuma alteração aplicada';
  end if;
  v_def := replace(v_def,v_old,v_new);
  execute v_def;
end $$;
