export interface User {
  id: string;
  email: string;
  role: 'admin' | 'athlete' | 'referee' | 'team' | 'staff';
  mustChangePassword?: boolean;
}

let token: string | null = localStorage.getItem('token');
export const getToken = () => token;
export const setToken = (t: string | null) => {
  token = t;
  t ? localStorage.setItem('token', t) : localStorage.removeItem('token');
};

export async function api<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') {
    setToken(null);
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('auth:expired'));
  }
  if (!res.ok) throw new Error(body.message || `Erro ${res.status}`);
  return body as T;
}

export const brl = (v: number | string) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const STATUS_PAG: Record<string, { label: string; color: 'success' | 'warning' | 'error' | 'info' }> = {
  PAGO: { label: '🟢 Pago', color: 'success' },
  PENDENTE: { label: '🟡 Pendente', color: 'warning' },
  CANCELADO: { label: '🔴 Cancelado', color: 'error' },
  EM_PROCESSAMENTO: { label: '🔵 Em processamento', color: 'info' },
};

export const METODO_PAG: Record<string, string> = {
  PIX: 'Pix',
  CARTAO: 'Cartão',
  BOLETO: 'Boleto',
  MERCADO_PAGO: 'Mercado Pago',
};

export const MODALIDADES: Record<string, { label: string; icon: string }> = {
  futebol: { label: 'Futebol', icon: '⚽' },
  futsal: { label: 'Futsal', icon: '🥅' },
  corrida_5km: { label: 'Corrida 5 km', icon: '🏃' },
  corrida_10km: { label: 'Corrida 10 km', icon: '🏃' },
  beach_tennis: { label: 'Tênis de praia', icon: '🎾' },
  outros: { label: 'Outros eventos', icon: '🏆' },
};
