// =========================================
//  HERBÁRIO COLETIVO — Configurações
// =========================================

// Supabase
const SUPABASE_URL = "https://zsfnzgtbbsilwdrtjnhf.supabase.co";
const SUPABASE_KEY = "sb_publishable_fXzC47op5udYPiD1Cc477A_jhXN6Iv7";

const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// Segurança do novo fluxo de submissões.
// Permanece desativada até a Edge Function e o Turnstile serem configurados.
const SEGURANCA_ENVIO_ATIVA = true;
// Chave pública oficial de teste da Cloudflare (sempre aprova).
// Trocar pela chave real antes da publicação.
const TURNSTILE_SITE_KEY = "1x00000000000000000000AA";

// Mapa — coordenadas iniciais (Três Lagoas, MS)
const MAPA_LAT_INICIAL = -20.79;
const MAPA_LNG_INICIAL = -51.70;
const MAPA_ZOOM_INICIAL = 13;
const MAPA_ZOOM_BUSCA   = 15;
const MAPA_ZOOM_PLANTA  = 16;
