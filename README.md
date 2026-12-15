# BOTMG

Aplicação independente BOTMG — frontend Vite, React e TypeScript.

## Desenvolvimento

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Supabase

O BOTMG usa um projeto Supabase próprio. Configure apenas estas variáveis de ambiente no ambiente de execução:

- `VITE_BOTMG_SUPABASE_URL`
- `VITE_BOTMG_SUPABASE_ANON_KEY`

A chave publishable/anon é pública por definição e depende de políticas RLS. Nunca coloque service_role ou secret keys no frontend, no GitHub ou em variáveis VITE_.

## Banco BOTMG

O schema atual do Typebot está versionado em [`supabase/schema.sql`](supabase/schema.sql). Ele contém tabelas para fluxos, comandos, templates, respostas de grupos e regras. Todas usam RLS e as políticas atuais exigem usuário autenticado. O frontend ainda precisa implementar a autenticação Supabase antes de gravar nessas tabelas.

## Escopo do repositório

Não incluir `node_modules/`, `dist/`, arquivos `.env*`, chaves privadas, sessões WhatsApp ou artefatos volumosos.
