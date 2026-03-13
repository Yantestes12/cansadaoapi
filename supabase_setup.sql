-- Execute este script no SQL Editor do seu Supabase para criar a tabela de Sessões

CREATE TABLE public.webhook_sessions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  remote_jid text NOT NULL UNIQUE,
  text_content text,
  images text[] DEFAULT '{}'::text[],
  openai_key text,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- Habilitar RLS se necessário, mas para webhook backend podemos deixar as politicas vazias (somente o service_role / anon key acessam)
