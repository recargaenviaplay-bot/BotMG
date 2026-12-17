-- Do not emit a second plain-text copy of the content of a "Copiar texto" block.
do $$
declare
 v_def text;
 v_old text := $old$    if coalesce(v_current_block->>'type','') = 'Espera' then
      v_delay_seconds := least(10,v_delay_seconds + greatest(1,case when coalesce(v_current_block->>'waitSeconds','') ~ '^[0-9]+$' then (v_current_block->>'waitSeconds')::integer else 5 end));
      v_piece := '';
    else
      v_piece := coalesce(v_current_block->>'body','');
    end if;$old$;
 v_new text := $new$    if coalesce(v_current_block->>'type','') = 'Espera' then
      v_delay_seconds := least(10,v_delay_seconds + greatest(1,case when coalesce(v_current_block->>'waitSeconds','') ~ '^[0-9]+$' then (v_current_block->>'waitSeconds')::integer else 5 end));
      v_piece := '';
    elsif coalesce(v_current_block->>'type','') = 'Copiar texto' then
      v_piece := '';
    else
      v_piece := coalesce(v_current_block->>'body','');
    end if;$new$;
begin
 v_def := pg_get_functiondef('public.botmg_process_waha_event(text,jsonb)'::regprocedure);
 if position(v_old in v_def)=0 then raise exception 'Trecho de espera não encontrado'; end if;
 execute replace(v_def,v_old,v_new);
end $$;
