import { useEffect, useState } from 'react';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack, TextField, Tooltip, Typography } from '@mui/material';
import PictureAsPdfRounded from '@mui/icons-material/PictureAsPdfRounded';
import { api } from '../../api';
import FormDialog from '../../components/FormDialog';
import AdminDataTable, { AdminTableColumn } from '../../components/AdminDataTable';
import { CompAdmin } from './Competicoes';
import FactCheckRounded from '@mui/icons-material/FactCheckRounded';
import GavelRounded from '@mui/icons-material/GavelRounded';

export const escalaChip = (j: any) => {
  const e = j.escalas?.[0];
  if (!e) return <Chip size="small" label="Sem árbitro" color="error" variant="outlined" />;
  const cor = e.resposta === 'ACEITO' ? 'success' : e.resposta === 'RECUSADO' ? 'error' : 'warning';
  return <Chip size="small" color={cor} label={`${e.arbitro.name} · ${e.resposta === 'ACEITO' ? 'confirmado' : e.resposta === 'RECUSADO' ? 'recusou' : 'aguardando'}`} />;
};

const vazio = { competicaoId: '', categoriaId: '', equipeAId: '', equipeBId: '', dataHora: '', local: '' };
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char] ?? char));

interface SumulaEquipe {
  id: string;
  nome: string;
  treinador?: string | null;
  auxiliares?: string | null;
  preparadorFisico?: string | null;
  comissao?: { nome: string; cargo?: string | null }[];
  atletas: { name: string; numeroCamisa?: number | null }[];
}

interface SumulaParaImpressao {
  jogo: {
    id: string;
    competicao: { nome: string };
    categoria: { nome: string };
    dataHora?: string | null;
    local?: string | null;
    equipeA: SumulaEquipe;
    equipeB: SumulaEquipe;
  };
}

function SumulaDetalhe({ jogoId, onClose }: { jogoId: string; onClose: () => void }) {
  const [data, setData] = useState<any>(null);
  const [erro, setErro] = useState('');
  useEffect(() => {
    setData(null);
    setErro('');
    api(`/sumulas/${jogoId}`).then(setData).catch((e) => setErro((e as Error).message));
  }, [jogoId]);

  if (erro) {
    return (
      <Dialog open onClose={onClose} fullWidth maxWidth="sm">
        <DialogTitle>Visualizar súmula</DialogTitle>
        <DialogContent>
          <Alert severity="error" sx={{ mt: 1 }}>{erro}</Alert>
          <Button sx={{ mt: 2 }} onClick={onClose}>Fechar</Button>
        </DialogContent>
      </Dialog>
    );
  }

  if (!data) {
    return (
      <Dialog open onClose={onClose} fullWidth maxWidth="sm">
        <DialogTitle>Visualizar súmula</DialogTitle>
        <DialogContent><Typography sx={{ py: 3 }} color="text.secondary">Carregando súmula…</Typography></DialogContent>
      </Dialog>
    );
  }

  const { jogo, sumula, resultado } = data;
  const eventos = [
    ...(sumula?.gols ?? []).map((gol: any) => ({
      minuto: gol.minuto,
      descricao: `${gol.tipo === 'OWN' ? 'Gol contra' : gol.tipo === 'PENALTY' ? 'Gol de pênalti' : 'Gol'} — ${gol.atleta.name}`,
    })),
    ...(sumula?.cartoes ?? []).map((cartao: any) => ({
      minuto: cartao.minuto,
      descricao: `Cartão ${cartao.tipo === 'AMARELO' ? 'amarelo' : 'vermelho'} — ${cartao.atleta.name}`,
    })),
    ...(sumula?.substituicoes ?? []).map((substituicao: any) => ({
      minuto: substituicao.minuto,
      descricao: `Substituição — sai ${substituicao.atletaSaiu.name}, entra ${substituicao.atletaEntra.name}`,
    })),
    ...(sumula?.ocorrencias ?? []).map((ocorrencia: any) => ({
      minuto: ocorrencia.minuto,
      descricao: `Ocorrência — ${ocorrencia.descricao}`,
    })),
  ].sort((a, b) => (a.minuto ?? 0) - (b.minuto ?? 0));

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle sx={{ fontWeight: 800 }}>{jogo.competicao.nome} · {jogo.categoria.nome}</DialogTitle>
      <DialogContent>
        <Typography variant="h4" textAlign="center" fontWeight={800} sx={{ my: 2 }}>
          {jogo.equipeA?.nome ?? 'Equipe A'} {resultado ? `${resultado.placarA} × ${resultado.placarB}` : '×'} {jogo.equipeB?.nome ?? 'Equipe B'}
        </Typography>
        <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ mb: 2 }}>
          {sumula?.arbitro?.name ? `Árbitro: ${sumula.arbitro.name}` : ''}
          {sumula?.encerradoEm ? ` · Finalizada em ${new Date(sumula.encerradoEm).toLocaleString('pt-BR')}` : ''}
        </Typography>
        <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>Eventos da partida</Typography>
        <Stack spacing={1} sx={{ p: 2, borderRadius: 2, bgcolor: '#f8fafc' }}>
          {eventos.map((evento, index) => (
            <Typography key={`${evento.minuto}-${index}`} variant="body2">
              <b>{evento.minuto == null ? '—' : `${evento.minuto}'`}</b> · {evento.descricao}
            </Typography>
          ))}
          {eventos.length === 0 && <Typography variant="body2" color="text.secondary">Sem eventos registrados.</Typography>}
        </Stack>
        {sumula?.observacoes && (
          <Typography sx={{ mt: 2 }}><b>Observações da arbitragem:</b> {sumula.observacoes}</Typography>
        )}
        <Button sx={{ mt: 2 }} onClick={onClose}>Fechar</Button>
      </DialogContent>
    </Dialog>
  );
}

export default function Jogos() {
  const [rows, setRows] = useState<any[]>([]);
  const [comps, setComps] = useState<CompAdmin[]>([]);
  const [equipes, setEquipes] = useState<any[]>([]);
  const [arbitros, setArbitros] = useState<any[]>([]);
  const [novo, setNovo] = useState(false);
  const [f, setF] = useState(vazio);
  const [escalar, setEscalar] = useState<any | null>(null);
  const [visualizarSumulaId, setVisualizarSumulaId] = useState<string | null>(null);
  const [partidaCadastrada, setPartidaCadastrada] = useState<{ id: string } | null>(null);
  const [arbitroId, setArbitroId] = useState('');
  const [erro, setErro] = useState('');
  const [gerandoSumulaId, setGerandoSumulaId] = useState<string | null>(null);

  const load = () => api<any[]>('/jogos').then(setRows).catch(() => {});
  useEffect(() => {
    load();
    api<CompAdmin[]>('/competicoes').then(setComps).catch(() => {});
    api<any[]>('/equipes').then(setEquipes).catch(() => {});
    api<any[]>('/arbitros').then(setArbitros).catch(() => {});
  }, []);

  const cats = comps.find((c) => c.id === f.competicaoId)?.categorias ?? [];

  const salvar = async () => {
    setErro('');
    try {
      const jogo = await api<{ id: string }>('/jogos', { method: 'POST', body: JSON.stringify({ ...f, dataHora: f.dataHora ? new Date(f.dataHora).toISOString() : '' }) });
      if (!jogo.id) throw new Error('A partida foi cadastrada, mas não foi possível identificar a súmula.');
      setNovo(false);
      setF(vazio);
      load();
      setPartidaCadastrada({ id: jogo.id });
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const salvarEscala = async () => {
    setErro('');
    try {
      await api(`/jogos/${escalar.id}/escala`, { method: 'POST', body: JSON.stringify({ arbitroId }) });
      setEscalar(null);
      setArbitroId('');
      load();
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const baixarSumula = async (jogoId: string) => {
    setErro('');
    const janela = window.open('', '_blank');
    if (!janela) {
      setErro('Permita a abertura de janelas para gerar a súmula em PDF.');
      return;
    }
    janela.document.write('<!doctype html><title>Preparando súmula</title><p>Preparando a súmula...</p>');
    setGerandoSumulaId(jogoId);
    try {
      const { jogo } = await api<SumulaParaImpressao>(`/sumulas/${jogoId}`);
      if (!jogo?.equipeA || !jogo.equipeB) throw new Error('O jogo não possui duas equipes cadastradas.');
      const data = jogo.dataHora ? new Date(jogo.dataHora).toLocaleDateString('pt-BR') : 'Não informado';
      const horario = jogo.dataHora ? new Date(jogo.dataHora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Não informado';
      const identificacao = jogo.id.slice(0, 8).toUpperCase();
      const linhasAtletas = (equipe: SumulaEquipe) => Array.from({ length: Math.max(22, equipe.atletas.length) }, (_, index) => {
        const atleta = equipe.atletas[index];
        const numero = atleta?.numeroCamisa == null ? '' : String(atleta.numeroCamisa);
        const nome = atleta?.name ?? '';
        return `<tr><td class="shirt">${escapeHtml(numero)}</td><td>${escapeHtml(nome)}</td><td class="signature"></td><td class="card-cell"></td><td class="card-cell"></td><td class="obs-cell"></td></tr>`;
      }).join('');
      const campoComissao = (cargo: string, nome?: string | null) => `
        <div class="staff-field"><b>${escapeHtml(cargo)}:</b><span>${nome ? escapeHtml(nome) : '________________________________'}</span></div>`;
      const equipeHtml = (equipe: SumulaEquipe, lado: string) => `
        <section class="team">
          <h2>Equipe ${lado} · ${escapeHtml(equipe.nome)}</h2>
          <div class="staff">
            ${campoComissao('Treinador', equipe.treinador)}
            ${campoComissao('Auxiliar técnico', equipe.auxiliares)}
            ${campoComissao('Preparador físico', equipe.preparadorFisico)}
            ${(equipe.comissao ?? []).map((membro) => campoComissao(membro.cargo || 'Comissão técnica', membro.nome)).join('')}
          </div>
          <table><thead><tr><th>Nº</th><th>Nome do atleta</th><th>Assinatura</th><th>A</th><th>V</th><th>OBS.</th></tr></thead>
          <tbody>${linhasAtletas(equipe)}</tbody></table>
        </section>`;
      const linhasEmBranco = (quantidade: number, colunas: number) => Array.from(
        { length: quantidade },
        () => `<tr>${Array.from({ length: colunas }, () => '<td></td>').join('')}</tr>`,
      ).join('');
      const rodape = `<footer>${escapeHtml(jogo.competicao.nome)} · Partida ${escapeHtml(identificacao)}</footer>`;
      const html = `<!doctype html>
        <html lang="pt-BR"><head><meta charset="utf-8"><title>Súmula - ${escapeHtml(jogo.equipeA.nome)} x ${escapeHtml(jogo.equipeB.nome)}</title>
        <style>
          @page{size:A4 landscape;margin:8mm}
          *{box-sizing:border-box}body{font:9px Arial,sans-serif;color:#111;margin:0}
          .sheet{position:relative;min-height:190mm;padding-bottom:9mm;break-after:page;page-break-after:always}
          .sheet:last-child{break-after:auto;page-break-after:auto}
          header{text-align:center;border-bottom:2px solid #222;padding:0 0 5px;margin-bottom:7px}
          .brand{font-size:9px;font-weight:bold;letter-spacing:1.6px;text-transform:uppercase}
          h1{font-size:17px;margin:3px 0}h2{font-size:11px;margin:0 0 5px}
          h3{font-size:10px;margin:8px 0 4px}
          .meta{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:6px 0}
          .meta div{border:1px solid #555;padding:4px;min-height:20px}
          .teams{display:grid;grid-template-columns:1fr 1fr;gap:7px}
          .team{min-width:0;break-inside:avoid}
          .team h2{border:1px solid #333;background:#eee;padding:5px}
          .staff{display:grid;grid-template-columns:1fr 1fr;gap:3px 6px;margin:4px 0}
          .staff-field{display:flex;gap:3px;min-width:0}
          .staff-field span{overflow-wrap:anywhere}
          table{width:100%;border-collapse:collapse;font-size:8px}
          th,td{border:1px solid #555;padding:2px 3px;height:4.2mm;text-align:left}
          th{background:#eee}.shirt,.card-cell{text-align:center}.shirt{width:8%}.signature{width:25%}
          .card-cell{width:5%}.obs-cell{width:11%}
          .section-block{margin:6px 0 10px}.section-block table{font-size:9px}
          .section-block td{height:4mm}
          .substitutions{display:grid;grid-template-columns:1fr 1fr;gap:8px}
          .substitutions h2{text-align:center}
          .score{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;border:1px solid #333;padding:10px;margin:10px 0;text-align:center;font-weight:bold}
          .signatures{display:grid;grid-template-columns:repeat(3,1fr);gap:18px 22px;margin-top:25px;text-align:center}
          .signatures div{border-top:1px solid #111;padding-top:4px;min-height:25px}
          footer{position:absolute;bottom:0;left:0;right:0;border-top:1px solid #777;padding-top:3px;text-align:right;font-size:7px}
          @media print{body{margin:0}.team{break-inside:avoid}}
          @media screen{body{max-width:1100px;margin:20px auto}.sheet{background:#fff;box-shadow:0 2px 12px #0002;margin-bottom:20px;padding:12px}}
        </style></head><body>
        <section class="sheet">
          <header><div class="brand">Gestão esportiva</div><h1>SÚMULA OFICIAL DE FUTEBOL</h1></header>
          <div class="meta">
            <div><b>Evento:</b> ${escapeHtml(jogo.competicao.nome)}</div>
            <div><b>Categoria:</b> ${escapeHtml(jogo.categoria.nome)}</div>
            <div><b>Fase:</b> __________________________________</div>
            <div><b>Identificação:</b> ${escapeHtml(identificacao)}</div>
            <div><b>Data:</b> ${escapeHtml(data)}</div>
            <div><b>Hora:</b> ${escapeHtml(horario)}</div>
            <div><b>Local:</b> ${escapeHtml(jogo.local || '________________________________')}</div>
            <div><b>Modalidade:</b> Futebol</div>
          </div>
          <div class="teams">${equipeHtml(jogo.equipeA, 'A')}${equipeHtml(jogo.equipeB, 'B')}</div>
          ${rodape}
        </section>
        <section class="sheet">
          <header><div class="brand">Gestão esportiva · ${escapeHtml(jogo.competicao.nome)}</div><h1>REGISTRO DA PARTIDA</h1></header>
          <div class="section-block">
            <h2>Gols da partida</h2>
            <table><thead><tr><th>Minuto</th><th>Equipe</th><th>Nº</th><th>Nome do atleta</th><th>Observação</th></tr></thead>
            <tbody>${linhasEmBranco(12, 5)}</tbody></table>
          </div>
          <div class="section-block">
            <h2>Cartões aplicados</h2>
            <table><thead><tr><th>Minuto</th><th>Equipe</th><th>Nº</th><th>Nome do atleta</th><th>Amarelo</th><th>Vermelho</th><th>Observação</th></tr></thead>
            <tbody>${linhasEmBranco(10, 7)}</tbody></table>
          </div>
          <div class="section-block">
            <h2>Ocorrências</h2>
            <table><thead><tr><th>Minuto</th><th>Descrição da ocorrência</th><th>Assinatura / registro</th></tr></thead>
            <tbody>${linhasEmBranco(4, 3)}</tbody></table>
          </div>
          ${rodape}
        </section>
        <section class="sheet">
          <header><div class="brand">Gestão esportiva · ${escapeHtml(jogo.competicao.nome)}</div><h1>SUBSTITUIÇÕES E ENCERRAMENTO</h1></header>
          <div class="substitutions">
            ${[jogo.equipeA, jogo.equipeB].map((equipe, index) => `
              <section>
                <h2>Equipe ${index === 0 ? 'A' : 'B'} · ${escapeHtml(equipe.nome)}</h2>
                <table><thead><tr><th>Minuto</th><th>Saiu · Nº</th><th>Entrou · Nº</th><th>Assinatura</th></tr></thead>
                <tbody>${linhasEmBranco(19, 4)}</tbody></table>
              </section>`).join('')}
          </div>
          <div class="score">
            <div>${escapeHtml(jogo.equipeA.nome)}<br><br>Placar: ______</div>
            <div>PLACAR FINAL<br><br>Vencedor: ________________________</div>
            <div>${escapeHtml(jogo.equipeB.nome)}<br><br>Placar: ______</div>
          </div>
          <div class="signatures">
            <div>Assinatura · Árbitro principal</div>
            <div>Assinatura · Auxiliar 1</div>
            <div>Assinatura · Auxiliar 2</div>
            <div>Assinatura · Delegado / mesário</div>
            <div>Assinatura · Maqueiro 1</div>
            <div>Assinatura · Maqueiro 2</div>
          </div>
          ${rodape}
        </section>
        <script>window.addEventListener('load',()=>setTimeout(()=>window.print(),300));</script>
        </body></html>`;
      janela.document.open();
      janela.document.write(html);
      janela.document.close();
    } catch (e) {
      janela.close();
      setErro((e as Error).message);
    } finally {
      setGerandoSumulaId(null);
    }
  };

  const columns: AdminTableColumn<any>[] = [
    {
      id: 'dataHora', label: 'Data', value: (jogo) => jogo.dataHora ? new Date(jogo.dataHora).getTime() : 0,
      searchValue: (jogo) => jogo.dataHora ? new Date(jogo.dataHora).toLocaleString('pt-BR') : '',
      render: (jogo) => jogo.dataHora ? new Date(jogo.dataHora).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—',
    },
    { id: 'competicao', label: 'Competição · categoria', value: (jogo) => `${jogo.competicao.nome} · ${jogo.categoria.nome}` },
    { id: 'jogo', label: 'Jogo', value: (jogo) => `${jogo.equipeA?.nome ?? ''} x ${jogo.equipeB?.nome ?? ''}` },
    { id: 'local', label: 'Local', value: (jogo) => jogo.local },
    {
      id: 'arbitragem', label: 'Arbitragem', value: (jogo) => jogo.escalas?.[0]?.resposta ?? 'SEM ÁRBITRO',
      filterOptions: [
        { value: 'SEM ÁRBITRO', label: 'Sem árbitro' },
        { value: 'PENDENTE', label: 'Aguardando' },
        { value: 'ACEITO', label: 'Confirmada' },
        { value: 'RECUSADO', label: 'Recusada' },
      ],
      render: (jogo) => escalaChip(jogo),
    },
    {
      id: 'situacao', label: 'Situação', value: (jogo) => jogo.status === 'FINISHED' ? 'Finalizado' : 'Agendado',
      filterOptions: [
        { value: 'Agendado', label: 'Agendados' },
        { value: 'Finalizado', label: 'Finalizados' },
      ],
      render: (jogo) => jogo.status === 'FINISHED' ? <Chip size="small" label={`${jogo.resultado?.placarA} × ${jogo.resultado?.placarB}`} /> : 'Agendado',
    },
    {
      id: 'acoes', label: 'Ações', value: () => '', sortable: false, align: 'right',
      render: (jogo) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
          {jogo.status === 'FINISHED' && (
            <Tooltip title="Visualizar súmula"><IconButton aria-label="Visualizar súmula" size="small" onClick={() => setVisualizarSumulaId(jogo.id)}><FactCheckRounded fontSize="small" /></IconButton></Tooltip>
          )}
          <Tooltip title="Imprimir / salvar súmula em PDF">
            <span>
              <IconButton aria-label="Imprimir súmula em PDF" size="small" onClick={() => baixarSumula(jogo.id)} disabled={gerandoSumulaId === jogo.id}>
                <PictureAsPdfRounded fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
          {jogo.status !== 'FINISHED' && jogo.escalas?.[0]?.resposta !== 'ACEITO' && (
            <Tooltip title={jogo.escalas?.length ? 'Trocar árbitro' : 'Escalar árbitro'}>
              <IconButton aria-label={jogo.escalas?.length ? 'Trocar árbitro' : 'Escalar árbitro'} size="small" onClick={() => { setErro(''); setArbitroId(''); setEscalar(jogo); }}>
                <GavelRounded fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      ),
    },
  ];

  return (
    <>
      <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
          <Typography variant="h4" fontWeight={800} sx={{ mt: 0.5 }}>Jogos</Typography>
        </Box>
        <Button variant="contained" onClick={() => { setErro(''); setNovo(true); }} sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}>Novo jogo</Button>
      </Box>

      {erro && !novo && !escalar && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
      <AdminDataTable
        rows={rows}
        columns={columns}
        rowKey={(jogo) => jogo.id}
        title="Calendário de jogos"
        searchLabel="Buscar jogo"
        emptyMessage="Nenhum jogo cadastrado."
        minWidth={1080}
      />

      <FormDialog open={novo} title="Novo jogo" erro={erro} onClose={() => setNovo(false)} onSubmit={salvar}>
        <TextField select label="Competição" value={f.competicaoId} onChange={(e) => setF({ ...f, competicaoId: e.target.value, categoriaId: '' })} required>
          {comps.map((c) => <MenuItem key={c.id} value={c.id}>{c.nome}</MenuItem>)}
        </TextField>
        <TextField select label="Categoria" value={f.categoriaId} onChange={(e) => setF({ ...f, categoriaId: e.target.value })} required disabled={!f.competicaoId}>
          {cats.map((k) => <MenuItem key={k.id} value={k.id}>{k.nome}</MenuItem>)}
        </TextField>
        <Stack direction="row" spacing={2}>
          <TextField select label="Equipe A (mandante)" value={f.equipeAId} onChange={(e) => setF({ ...f, equipeAId: e.target.value })} required fullWidth>
            {equipes.map((e) => <MenuItem key={e.id} value={e.id}>{e.nome}</MenuItem>)}
          </TextField>
          <TextField select label="Equipe B (visitante)" value={f.equipeBId} onChange={(e) => setF({ ...f, equipeBId: e.target.value })} required fullWidth>
            {equipes.map((e) => <MenuItem key={e.id} value={e.id}>{e.nome}</MenuItem>)}
          </TextField>
        </Stack>
        <TextField label="Data e horário" type="datetime-local" value={f.dataHora} onChange={(e) => setF({ ...f, dataHora: e.target.value })} InputLabelProps={{ shrink: true }} required />
        <TextField label="Local" value={f.local} onChange={(e) => setF({ ...f, local: e.target.value })} />
      </FormDialog>

      <Dialog open={!!partidaCadastrada} onClose={() => setPartidaCadastrada(null)} fullWidth maxWidth="xs">
        <DialogTitle>Partida cadastrada</DialogTitle>
        <DialogContent>
          <Typography>
            Deseja baixar ou imprimir a súmula agora? Ela será preenchida com os atletas inscritos na categoria da partida.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPartidaCadastrada(null)}>Agora não</Button>
          <Button
            variant="contained"
            startIcon={<PictureAsPdfRounded />}
            onClick={() => {
              const jogoId = partidaCadastrada?.id;
              setPartidaCadastrada(null);
              if (jogoId) void baixarSumula(jogoId);
            }}
          >
            Baixar súmula
          </Button>
        </DialogActions>
      </Dialog>

      <FormDialog open={!!escalar} title={`Escalar árbitro — ${escalar?.equipeA?.nome} x ${escalar?.equipeB?.nome}`} erro={erro}
        submitLabel="Escalar" onClose={() => setEscalar(null)} onSubmit={salvarEscala}>
        <TextField select label="Árbitro" value={arbitroId} onChange={(e) => setArbitroId(e.target.value)} required>
          {arbitros.filter((a) => a.available).map((a) => <MenuItem key={a.id} value={a.id}>{a.name}{a.certificationLevel ? ` (${a.certificationLevel})` : ''}</MenuItem>)}
        </TextField>
        <Typography variant="caption" color="text.secondary">O árbitro receberá a escala na área dele e precisará aceitar.</Typography>
      </FormDialog>
      {visualizarSumulaId && (
        <SumulaDetalhe jogoId={visualizarSumulaId} onClose={() => setVisualizarSumulaId(null)} />
      )}
    </>
  );
}
