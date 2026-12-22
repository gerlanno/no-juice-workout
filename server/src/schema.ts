// Os dados do app vivem no Supabase do usuário (tabelas fit_*), acessados
// pelo proxy em actions.ts. O banco local do artefato não guarda registros;
// esta tabela existe só para o runtime ter um schema válido.
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const appMeta = sqliteTable("app_meta", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  key: text("key").notNull(),
  value: text("value"),
});
