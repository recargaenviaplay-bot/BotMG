-- Native Pix-key messages for the WPPConnect provider only.
-- WAHA keeps the existing text fallback; the provider discriminator prevents
-- changing the live WAHA behavior during the staged migration.
do $$
declare
  function_sql text;
  old_text text;
  new_text text;
begin
  function_sql := pg_get_functiondef('public.botmg_process_waha_event(text,jsonb)'::regprocedure);
  old_text := $old$v_reply := 'Chave Pix: ' || (v_option->>'pixKey');
        update public.botmg_conversations set current_block_id=null,flow_id=null,flow_state=jsonb_build_object('completed_flow',v_flow_key) where id=v_conversation_id;
        return jsonb_build_object('accepted',true,'stored',true,'reply',jsonb_build_object('chatId',v_chat_id,'text',v_reply,'imageData',v_reply_image_data,'delaySeconds',v_delay_seconds,'messageId',v_payload->>'id'));$old$;
  new_text := $new$if coalesce(p_event->>'provider','') = 'wppconnect' then
          update public.botmg_conversations set current_block_id=null,flow_id=null,flow_state=jsonb_build_object('completed_flow',v_flow_key) where id=v_conversation_id;
          return jsonb_build_object('accepted',true,'stored',true,'reply',jsonb_build_object(
            'chatId',v_chat_id,
            'pixKey',jsonb_build_object(
              'key',v_option->>'pixKey',
              'keyType',coalesce(v_option->>'pixKeyType','EVP'),
              'name',coalesce(v_option->>'pixName','BOTMG'),
              'instructions',coalesce(v_option->>'pixInstructions','Use esta chave para realizar o pagamento.')
            ),
            'delaySeconds',v_delay_seconds,
            'messageId',v_payload->>'id'
          ));
        end if;
        v_reply := 'Chave Pix: ' || (v_option->>'pixKey');
        update public.botmg_conversations set current_block_id=null,flow_id=null,flow_state=jsonb_build_object('completed_flow',v_flow_key) where id=v_conversation_id;
        return jsonb_build_object('accepted',true,'stored',true,'reply',jsonb_build_object('chatId',v_chat_id,'text',v_reply,'imageData',v_reply_image_data,'delaySeconds',v_delay_seconds,'messageId',v_payload->>'id'));$new$;
  if position(new_text in function_sql) > 0 then
    return;
  end if;
  if position(old_text in function_sql) = 0 then
    raise exception 'Trecho original da ação Pix não encontrado; migração cancelada.';
  end if;
  function_sql := replace(function_sql, old_text, new_text);
  execute function_sql;
end
$$;
