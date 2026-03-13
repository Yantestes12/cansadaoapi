const { Client } = require('pg');

async function setupDatabase() {
  console.log("Iniciando a criação da tabela no Supabase (Postgres)...");
  
  // Tentando conectar usando o host externo provável, já que "supabase_db" é interno do Docker
  const client = new Client({
    host: 'supabase.cansadaorepasse.cloud',
    port: 5432,
    user: 'postgres',
    password: 'fd3acf267b534417a56446b423126069',
    database: 'postgres',
    // SSL pode ser necessário dependendo de como o Supabase foi exposto
    ssl: { rejectUnauthorized: false }
  });

  try {
    await client.connect();
    console.log("✅ Conectado ao banco de dados!");

    const createTableQuery = `
      CREATE TABLE IF NOT EXISTS public.webhook_sessions (
        id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
        remote_jid text NOT NULL UNIQUE,
        text_content text,
        images text[] DEFAULT '{}'::text[],
        openai_key text,
        created_at timestamp with time zone DEFAULT now(),
        updated_at timestamp with time zone DEFAULT now()
      );
    `;

    await client.query(createTableQuery);
    console.log("✅ Tabela 'webhook_sessions' criada/verificada com sucesso!");

  } catch (error) {
    console.error("❌ Ocorreu um erro ao conectar ou criar a tabela:");
    console.error(error.message);
    console.log("\nDica: Se o erro for de conexão (timeout ou host), significa que a porta 5432 não está exposta publicamente no servidor do Supabase.");
  } finally {
    await client.end();
  }
}

setupDatabase();
