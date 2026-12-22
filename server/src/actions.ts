// NOJUICE Workout — proxy server-side para o Supabase do usuário.
//
// Por que proxy: na versão web (muse.ai) o CSP do artefato bloqueia fetch
// direto do navegador para domínios externos, então o login falhava no PC.
// Aqui TODAS as chamadas ao Supabase saem do servidor; o navegador só fala
// com estas ações. A chave publishable é pública por design (quem protege
// os dados é o login + RLS); a chave secret NUNCA entra neste app.

import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";

const SUPABASE_URL = "https://cyrvkuwfjuhbcqttccry.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_xsTxXn79PQQoo6KYuPXLTA_b1tz2yN5";

const sessionSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string(),
  expires_at: z.number(),
  email: z.string(),
});

const authResponse = z.object({
  ok: z.boolean(),
  session: sessionSchema.nullable(),
  error: z.string().nullable(),
  detail: z.string().nullable(),
});

type AuthResult = z.infer<typeof authResponse>;

function authErrorPt(status: number, body: string): string {
  let code = "";
  let msg = "";
  try {
    const parsed = JSON.parse(body) as { error_code?: string; msg?: string; message?: string; error_description?: string };
    code = parsed.error_code ?? "";
    msg = parsed.msg ?? parsed.message ?? parsed.error_description ?? "";
  } catch {
    msg = body;
  }
  if (code === "invalid_credentials" || /invalid login credentials/i.test(msg)) {
    return "E-mail ou senha incorretos. Confira e tente de novo.";
  }
  if (code === "email_not_confirmed" || /email not confirmed/i.test(msg)) {
    return "Este e-mail ainda não foi confirmado no Supabase.";
  }
  if (status === 429 || /rate limit/i.test(msg)) {
    return "Muitas tentativas seguidas. Espere um pouco e tente de novo.";
  }
  if (/refresh token/i.test(msg)) {
    return "Sua sessão expirou. Entre de novo.";
  }
  return msg ? `O servidor recusou o acesso: ${msg}` : `O servidor recusou o acesso (HTTP ${status}).`;
}

async function authCall(path: string, payload: unknown, accessToken?: string): Promise<AuthResult> {
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, {
      method: "POST",
      headers: {
        apikey: PUBLISHABLE_KEY,
        "Content-Type": "application/json",
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(payload ?? {}),
    });
  } catch (err) {
    return {
      ok: false,
      session: null,
      error: "Sem conexão com o servidor. Confira a internet e tente de novo.",
      detail: err instanceof Error ? err.message : String(err),
    };
  }
  const text = await res.text();
  if (!res.ok) {
    return { ok: false, session: null, error: authErrorPt(res.status, text), detail: `HTTP ${res.status}` };
  }
  if (path === "logout") {
    return { ok: true, session: null, error: null, detail: null };
  }
  try {
    const data = JSON.parse(text) as {
      access_token?: string;
      refresh_token?: string;
      expires_at?: number;
      expires_in?: number;
      user?: { email?: string };
    };
    if (!data.access_token || !data.refresh_token) {
      return { ok: false, session: null, error: "Resposta inesperada do servidor de login.", detail: null };
    }
    return {
      ok: true,
      session: {
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expires_at: data.expires_at ?? Math.floor(Date.now() / 1000) + (data.expires_in ?? 3600),
        email: data.user?.email ?? "",
      },
      error: null,
      detail: null,
    };
  } catch {
    return { ok: false, session: null, error: "Resposta inesperada do servidor de login.", detail: null };
  }
}

// Só as tabelas de treino do app, só REST. Nada de caminho arbitrário.
const REST_PATH =
  /^rest\/v1\/fit_(exercises|routines|routine_exercises|workouts|workout_sets|body_measurements)(\?[A-Za-z0-9_=&.,%()*+\-:~!']+)?$/;

export const Actions = {
  sbLogin: defineAction({
    description: "Faz login no Supabase do usuário (e-mail e senha) pelo servidor e devolve a sessão.",
    request: z.object({
      email: z.string().trim().min(3).max(254),
      password: z.string().min(1).max(256),
    }),
    response: authResponse,
    async handler(_ctx, args): Promise<AuthResult> {
      return authCall("token?grant_type=password", { email: args.email, password: args.password });
    },
  }),

  sbRefresh: defineAction({
    description: "Renova a sessão do Supabase usando o refresh token guardado no navegador.",
    request: z.object({ refresh_token: z.string().min(1).max(4096) }),
    response: authResponse,
    async handler(_ctx, args): Promise<AuthResult> {
      return authCall("token?grant_type=refresh_token", { refresh_token: args.refresh_token });
    },
  }),

  sbLogout: defineAction({
    description: "Encerra a sessão no Supabase (best-effort; a sessão local é apagada de qualquer forma).",
    request: z.object({ access_token: z.string().min(1).max(8192) }),
    response: authResponse,
    async handler(_ctx, args): Promise<AuthResult> {
      return authCall("logout", {}, args.access_token);
    },
  }),

  sbRequest: defineAction({
    description:
      "Proxy REST para as tabelas fit_* do Supabase do usuário, com o JWT dele (RLS mantido). Devolve status HTTP e corpo bruto em JSON.",
    request: z.object({
      access_token: z.string().min(1).max(8192),
      method: z.enum(["GET", "POST", "PATCH", "DELETE"]),
      path: z.string().min(1).max(4096),
      body: z.string().max(262144).nullable().default(null),
      prefer: z.string().max(256).nullable().default(null),
    }),
    response: z.object({
      status: z.number(),
      body: z.string(),
    }),
    async handler(_ctx, args) {
      if (!REST_PATH.test(args.path)) {
        return { status: 400, body: JSON.stringify({ message: "Caminho não permitido neste app." }) };
      }
      try {
        const res = await fetch(`${SUPABASE_URL}/${args.path}`, {
          method: args.method,
          headers: {
            apikey: PUBLISHABLE_KEY,
            Authorization: `Bearer ${args.access_token}`,
            ...(args.body !== null ? { "Content-Type": "application/json" } : {}),
            ...(args.prefer ? { Prefer: args.prefer } : {}),
          },
          ...(args.body !== null ? { body: args.body } : {}),
        });
        return { status: res.status, body: await res.text() };
      } catch (err) {
        return {
          status: 0,
          body: JSON.stringify({
            message: "Sem conexão com o servidor. Confira a internet e tente de novo.",
            detail: err instanceof Error ? err.message : String(err),
          }),
        };
      }
    },
  }),
} satisfies ActionsModule;
