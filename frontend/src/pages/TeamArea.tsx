import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, AppBar, Avatar, Box, Button, Card, CardContent, Checkbox, Dialog, DialogActions, DialogContent,
  Chip, DialogTitle, Divider, Drawer, FormControlLabel, FormGroup, IconButton, List, ListItemButton, ListItemIcon,
  ListItemText, ListSubheader, MenuItem, Stack, TextField, Toolbar, Tooltip, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import DashboardRounded from '@mui/icons-material/DashboardRounded';
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded';
import EditRounded from '@mui/icons-material/EditRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import LocationOnRounded from '@mui/icons-material/LocationOnRounded';
import MenuRounded from '@mui/icons-material/MenuRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import PeopleAltRounded from '@mui/icons-material/PeopleAltRounded';
import PaymentsRounded from '@mui/icons-material/PaymentsRounded';
import SportsScoreRounded from '@mui/icons-material/SportsScoreRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import { api, brl } from '../api';
import { useAuth } from '../auth';
import { formatarCpf, validarCpf } from '../cpf';
import FieldLocationPicker from '../components/FieldLocationPicker';
import AdminDataTable, { AdminTableColumn } from '../components/AdminDataTable';
import FormDialog from '../components/FormDialog';

const TEAM_MENU = [
  { title: 'INÍCIO', items: [{ label: 'Minha equipe', path: '/equipe', icon: <DashboardRounded /> }] },
  {
    title: 'GESTÃO',
    items: [
      { label: 'Competições e categorias', path: '/equipe/categorias', icon: <EmojiEventsRounded /> },
      { label: 'Elenco', path: '/equipe/elenco', icon: <PeopleAltRounded /> },
      { label: 'Comissão técnica', path: '/equipe/comissao', icon: <GroupsRounded /> },
      { label: 'Campo principal', path: '/equipe/campo', icon: <LocationOnRounded /> },
      { label: 'Resultados e eventos', path: '/equipe/resultados', icon: <SportsScoreRounded /> },
    ],
  },
];

interface Equipe {
  id: string;
  nome: string;
  treinador?: string | null;
  auxiliares?: string | null;
  preparadorFisico?: string | null;
  campoEndereco?: string | null;
  campoNumero?: string | null;
  campoComplemento?: string | null;
  campoLatitude?: number | null;
  campoLongitude?: number | null;
  categoriasEquipe: CategoriaEquipe[];
}

interface CategoriaEquipe {
  id: string;
  categoriaId: string;
  valorInscricao: string;
  statusPagamento: 'ISENTO' | 'PENDENTE' | 'PAGO';
  treinador?: string | null;
  auxiliares?: string | null;
  preparadorFisico?: string | null;
  categoria: {
    id: string;
    nome: string;
    idadeMin?: number | null;
    idadeMax?: number | null;
    competicao: { id: string; nome: string };
  };
  atletas: { atleta: Atleta }[];
  pagamentosEquipe: {
    pagamento: {
      id: string;
      valor: string;
      status: string;
      checkoutUrl?: string | null;
      categoriasEquipe: { equipeCategoriaId: string }[];
    };
  }[];
  comissaoEquipe: { membroId: string; funcao: string | null; membro: { id: string; nome: string } }[];
}

interface Categoria {
  id: string;
  nome: string;
  competicaoId: string;
  competicao: string;
  valorInscricao: string;
  idadeMin?: number | null;
  idadeMax?: number | null;
}

interface Competicao {
  id: string;
  nome: string;
  categorias: { id: string; nome: string; valorInscricao: string; idadeMin?: number | null; idadeMax?: number | null }[];
}

interface Atleta {
  id: string;
  name: string;
  numeroCamisa?: number | null;
  birthDate?: string | null;
  cpf?: string | null;
  naturalidade?: string | null;
  nomeMae?: string | null;
  nomePai?: string | null;
  telefoneContato?: string | null;
  foto?: string | null;
  gender?: string | null;
  categoriasAssociadas?: { id: string; nome: string; competicao: string }[];
}

interface MembroComissao {
  id: string;
  nome: string;
  cargo?: string | null;
  cpf?: string | null;
  birthDate?: string | null;
  endereco?: string | null;
  numeroEndereco?: string | null;
  telefone?: string | null;
  foto?: string | null;
}

interface CategoriaDraft {
  treinador: string;
  auxiliares: string;
  preparadorFisico: string;
  atletaIds: string[];
  comissao: { membroId: string; funcao: string }[];
}

interface MembroComissaoForm {
  nome: string;
  cargo: string;
  cpf: string;
  birthDate: string;
  endereco: string;
  numeroEndereco: string;
  telefone: string;
}

const CARGOS_COMISSAO = [
  'Treinador',
  'Auxiliar técnico',
  'Preparador físico',
  'Presidente',
  'Diretor',
  'Fisioterapeuta',
  'Médico',
  'Massagista',
  'Supervisor',
  'Outro',
];

const membroVazio: MembroComissaoForm = {
  nome: '',
  cargo: '',
  cpf: '',
  birthDate: '',
  endereco: '',
  numeroEndereco: '',
  telefone: '',
};

interface Evento {
  id: string;
  minuto: number;
  atleta: { name: string };
  tipo?: string;
}

interface Jogo {
  id: string;
  dataHora?: string | null;
  competicao: { id: string; nome: string };
  categoria: { nome: string };
  equipeA?: { nome: string } | null;
  equipeB?: { nome: string } | null;
  resultado?: { placarA: number; placarB: number } | null;
  sumula?: { gols: Evento[]; cartoes: Evento[] } | null;
}

function formatarDataNascimento(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}/${month}/${year}`;
}

export default function TeamArea() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [equipe, setEquipe] = useState<Equipe | null>(null);
  const [atletas, setAtletas] = useState<Atleta[]>([]);
  const [jogos, setJogos] = useState<Jogo[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [editandoEquipe, setEditandoEquipe] = useState(false);
  const [nomeEquipe, setNomeEquipe] = useState('');
  const [categoriaIds, setCategoriaIds] = useState<string[]>([]);
  const [categoriaAtivaId, setCategoriaAtivaId] = useState('');
  const [rascunhosCategoria, setRascunhosCategoria] = useState<Record<string, CategoriaDraft>>({});
  const [categoriasCopiarComissaoIds, setCategoriasCopiarComissaoIds] = useState<string[]>([]);
  const [dialogCategoriaAberto, setDialogCategoriaAberto] = useState(false);
  const [categoriaEditandoId, setCategoriaEditandoId] = useState('');
  const [categoriaFormIds, setCategoriaFormIds] = useState<string[]>([]);
  const [categoriaExcluirId, setCategoriaExcluirId] = useState('');
  const [membrosComissao, setMembrosComissao] = useState<MembroComissao[]>([]);
  const [membroEditandoId, setMembroEditandoId] = useState('');
  const [membroExcluir, setMembroExcluir] = useState<MembroComissao | null>(null);
  const [dialogMembroAberto, setDialogMembroAberto] = useState(false);
  const [formMembro, setFormMembro] = useState<MembroComissaoForm>(membroVazio);
  const [fotoMembro, setFotoMembro] = useState('');
  const [campo, setCampo] = useState({ endereco: '', numero: '', complemento: '' });
  const [posicaoCampo, setPosicaoCampo] = useState<[number, number] | null>(null);
  const [novoAtleta, setNovoAtleta] = useState({
    name: '',
    numeroCamisa: '',
    birthDate: '',
    cpf: '',
    naturalidade: '',
    nomeMae: '',
    nomePai: '',
    telefoneContato: '',
    gender: '',
  });
  const [fotoAtleta, setFotoAtleta] = useState('');
  const [atletaDialogAberto, setAtletaDialogAberto] = useState(false);
  const [atletaEditandoId, setAtletaEditandoId] = useState('');
  const [atletaExcluir, setAtletaExcluir] = useState<Atleta | null>(null);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [pagando, setPagando] = useState(false);
  const [mobileMenuAberto, setMobileMenuAberto] = useState(false);

  const carregar = async () => {
    try {
      const [equipes, listaAtletas, listaJogos, competicoes] = await Promise.all([
        api<Equipe[]>('/equipes'),
        api<Atleta[]>('/atletas'),
        api<Jogo[]>('/equipe/partidas'),
        api<Competicao[]>('/competicoes'),
      ]);
      const minhaEquipe = equipes[0] ?? null;
      const listaMembros = minhaEquipe
        ? await api<MembroComissao[]>(`/equipes/${minhaEquipe.id}/comissao`)
        : [];
      setEquipe(minhaEquipe);
      setNomeEquipe(minhaEquipe?.nome ?? '');
      setCampo({
        endereco: minhaEquipe?.campoEndereco ?? '',
        numero: minhaEquipe?.campoNumero ?? '',
        complemento: minhaEquipe?.campoComplemento ?? '',
      });
      setPosicaoCampo(
        minhaEquipe?.campoLatitude != null && minhaEquipe.campoLongitude != null
          ? [minhaEquipe.campoLatitude, minhaEquipe.campoLongitude]
          : null,
      );
      setMembrosComissao(listaMembros);
      const vinculos = minhaEquipe?.categoriasEquipe ?? [];
      const idsCategoria = vinculos.map((vinculo) => vinculo.categoriaId);
      setCategoriaIds(idsCategoria);
      setCategoriaAtivaId((ativa) => idsCategoria.includes(ativa) ? ativa : idsCategoria[0] ?? '');
      setRascunhosCategoria(Object.fromEntries(vinculos.map((vinculo) => [
        vinculo.categoriaId,
        {
          treinador: vinculo.treinador ?? '',
          auxiliares: vinculo.auxiliares ?? '',
          preparadorFisico: vinculo.preparadorFisico ?? '',
          atletaIds: vinculo.atletas.map(({ atleta }) => atleta.id),
          comissao: vinculo.comissaoEquipe.map(({ membroId, funcao }) => ({
            membroId,
            funcao: funcao ?? '',
          })),
        },
      ])));
      setCategorias(competicoes.flatMap((competicao) =>
        competicao.categorias.map((categoria) => ({
          ...categoria,
          competicaoId: competicao.id,
          competicao: competicao.nome,
        })),
      ));
      setAtletas(listaAtletas);
      setJogos(listaJogos);
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  useEffect(() => { void carregar(); }, []);

  const salvarEquipe = async (e: FormEvent) => {
    e.preventDefault();
    setErro('');
    setSalvando(true);
    try {
      const body = JSON.stringify({ nome: nomeEquipe });
      if (equipe) {
        await api(`/equipes/${equipe.id}`, { method: 'PUT', body });
        setEditandoEquipe(false);
      } else {
        await api('/equipes', { method: 'POST', body });
      }
      await carregar();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const salvarLocalizacao = async () => {
    if (!equipe) return;
    setErro('');
    setMensagem('');
    setSalvando(true);
    try {
      const dados = {
        campoEndereco: campo.endereco,
        campoNumero: campo.numero,
        campoComplemento: campo.complemento,
        campoLatitude: posicaoCampo?.[0] ?? null,
        campoLongitude: posicaoCampo?.[1] ?? null,
      };
      await api(`/equipes/${equipe.id}`, { method: 'PUT', body: JSON.stringify(dados) });
      setEquipe((atual) => atual ? {
        ...atual,
        campoEndereco: dados.campoEndereco,
        campoNumero: dados.campoNumero,
        campoComplemento: dados.campoComplemento,
        campoLatitude: dados.campoLatitude,
        campoLongitude: dados.campoLongitude,
      } : atual);
      setMensagem('Localização do campo salva.');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const usarMinhaLocalizacao = () => {
    setErro('');
    if (!navigator.geolocation) {
      setErro('Este navegador não oferece acesso à localização. Marque o campo diretamente no mapa.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => setPosicaoCampo([coords.latitude, coords.longitude]),
      () => setErro('Não foi possível obter sua localização. Verifique a permissão do navegador ou marque o campo no mapa.'),
      { enableHighAccuracy: true, timeout: 10000 },
    );
  };

  const novoRascunhoCategoria = (): CategoriaDraft => ({
    treinador: equipe?.treinador ?? '',
    auxiliares: equipe?.auxiliares ?? '',
    preparadorFisico: equipe?.preparadorFisico ?? '',
    atletaIds: [],
    comissao: [],
  });

  const alterarRascunhoCategoria = (id: string, atualizacao: Partial<CategoriaDraft>) => {
    setRascunhosCategoria((atuais) => ({
      ...atuais,
      [id]: { ...(atuais[id] ?? novoRascunhoCategoria()), ...atualizacao },
    }));
  };

  const persistirCategorias = async (ids: string[], rascunhos: Record<string, CategoriaDraft>): Promise<boolean> => {
    if (!equipe) return false;
    setErro('');
    setSalvando(true);
    try {
      const resultado = await api<CategoriaEquipe[]>(`/equipes/${equipe.id}/categorias`, {
        method: 'PUT',
        body: JSON.stringify({
          categorias: ids.map((id) => ({
            categoriaId: id,
            ...(rascunhos[id] ?? novoRascunhoCategoria()),
          })),
        }),
      });
      setCategoriaIds(resultado.map((item) => item.categoriaId));
      setRascunhosCategoria(Object.fromEntries(resultado.map((item) => [
        item.categoriaId,
        {
          treinador: item.treinador ?? '',
          auxiliares: item.auxiliares ?? '',
          preparadorFisico: item.preparadorFisico ?? '',
          atletaIds: item.atletas.map(({ atleta }) => atleta.id),
          comissao: item.comissaoEquipe.map(({ membroId, funcao }) => ({ membroId, funcao: funcao ?? '' })),
        },
      ])));
      setCategoriaAtivaId((atual) => resultado.some((item) => item.categoriaId === atual)
        ? atual
        : resultado[0]?.categoriaId ?? '');
      setEquipe((atual) => atual ? { ...atual, categoriasEquipe: resultado } : atual);
      setMensagem('Categorias, comissão e elencos salvos.');
      return true;
    } catch (e) {
      setErro((e as Error).message);
      return false;
    } finally {
      setSalvando(false);
    }
  };

  const salvarCategorias = () => persistirCategorias(categoriaIds, rascunhosCategoria);

  const pagarCategoriasEquipe = async (equipeCategoriaIds: string[]) => {
    if (!equipe || !equipeCategoriaIds.length) return;
    setErro('');
    setPagando(true);
    try {
      const resultado = await api<{ checkoutUrl: string }>(`/equipes/${equipe.id}/categorias/pagamento`, {
        method: 'POST',
        body: JSON.stringify({ categoriaIds: equipeCategoriaIds }),
      });
      window.location.assign(resultado.checkoutUrl);
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setPagando(false);
    }
  };

  const copiarComissaoParaCategorias = async () => {
    const comissaoOrigem = rascunhosCategoria[categoriaAtivaId]?.comissao ?? [];
    const destinos = categoriasCopiarComissaoIds.filter((id) => id !== categoriaAtivaId);
    if (!comissaoOrigem.length) {
      setErro('Selecione ao menos um integrante na comissão da categoria atual.');
      return;
    }
    if (!destinos.length) {
      setErro('Selecione uma ou mais categorias de destino.');
      return;
    }

    const novosRascunhos = { ...rascunhosCategoria };
    for (const id of destinos) {
      novosRascunhos[id] = {
        ...(novosRascunhos[id] ?? novoRascunhoCategoria()),
        comissao: comissaoOrigem.map((item) => ({ ...item })),
      };
    }
    if (await persistirCategorias(categoriaIds, novosRascunhos)) {
      setCategoriasCopiarComissaoIds([]);
      setMensagem('Comissão copiada para as categorias selecionadas.');
    }
  };

  const abrirNovaCategoria = () => {
    setCategoriaEditandoId('');
    setCategoriaFormIds([]);
    setErro('');
    setDialogCategoriaAberto(true);
  };

  const abrirEdicaoCategoria = (categoriaId: string) => {
    setCategoriaEditandoId(categoriaId);
    setCategoriaFormIds([categoriaId]);
    setErro('');
    setDialogCategoriaAberto(true);
  };

  const salvarVinculoCategoria = async () => {
    const idsSelecionados = [...new Set(categoriaFormIds)];
    if (idsSelecionados.length === 0) {
      setErro(categoriaEditandoId ? 'Selecione uma categoria.' : 'Selecione categorias de uma ou mais competições.');
      return;
    }

    if (categoriaEditandoId) {
      const novaCategoriaId = idsSelecionados[0];
      const novosIds = categoriaIds.map((id) => id === categoriaEditandoId ? novaCategoriaId : id);
      if (new Set(novosIds).size !== novosIds.length) {
        setErro('Esta equipe já está inscrita na categoria selecionada.');
        return;
      }
      const novosRascunhos = { ...rascunhosCategoria };
      if (categoriaEditandoId !== novaCategoriaId) {
        novosRascunhos[novaCategoriaId] = novosRascunhos[categoriaEditandoId] ?? novoRascunhoCategoria();
        delete novosRascunhos[categoriaEditandoId];
      }
      if (await persistirCategorias(novosIds, novosRascunhos)) setDialogCategoriaAberto(false);
      return;
    }

    if (idsSelecionados.some((id) => categoriaIds.includes(id))) {
      setErro('A equipe já está inscrita em uma ou mais categorias selecionadas.');
      return;
    }
    const novosRascunhos = { ...rascunhosCategoria };
    for (const id of idsSelecionados) {
      if (!novosRascunhos[id]) novosRascunhos[id] = novoRascunhoCategoria();
    }
    if (await persistirCategorias([...categoriaIds, ...idsSelecionados], novosRascunhos)) {
      setDialogCategoriaAberto(false);
    }
  };

  const excluirVinculoCategoria = async () => {
    if (!categoriaExcluirId) return;
    const novosIds = categoriaIds.filter((id) => id !== categoriaExcluirId);
    const novosRascunhos = { ...rascunhosCategoria };
    delete novosRascunhos[categoriaExcluirId];
    if (await persistirCategorias(novosIds, novosRascunhos)) setCategoriaExcluirId('');
  };

  const selecionarImagem = (event: ChangeEvent<HTMLInputElement>, salvarFoto: (foto: string) => void) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setErro('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setErro('Escolha uma foto JPG, PNG ou WEBP.');
      return;
    }
    if (file.size > 1_000_000) {
      setErro('A foto deve ter no máximo 1 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string' || reader.result.length > 1_400_000) {
        setErro('Não foi possível carregar a foto. Escolha uma imagem menor que 1 MB.');
        return;
      }
      salvarFoto(reader.result);
    };
    reader.onerror = () => setErro('Não foi possível ler a foto selecionada.');
    reader.readAsDataURL(file);
  };

  const salvarMembroComissao = async () => {
    if (!equipe) return;
    setErro('');
    setMensagem('');
    setSalvando(true);
    try {
      const payload = {
        ...formMembro,
        cpf: formMembro.cpf.replace(/\D/g, ''),
        birthDate: formMembro.birthDate || null,
        foto: fotoMembro || null,
      };
      const membro = await api<MembroComissao>(
        membroEditandoId
          ? `/equipes/${equipe.id}/comissao/${membroEditandoId}`
          : `/equipes/${equipe.id}/comissao`,
        {
          method: membroEditandoId ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        },
      );
      setMembrosComissao((atuais) => [
        ...atuais.filter((atual) => atual.id !== membro.id),
        membro,
      ].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
      setMembroEditandoId('');
      setFormMembro(membroVazio);
      setFotoMembro('');
      setDialogMembroAberto(false);
      setMensagem('Integrante da comissão salvo.');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const abrirNovoMembro = () => {
    setMembroEditandoId('');
    setFormMembro(membroVazio);
    setFotoMembro('');
    setErro('');
    setDialogMembroAberto(true);
  };

  const editarMembroComissao = (membro: MembroComissao) => {
    setMembroEditandoId(membro.id);
    setFormMembro({
      nome: membro.nome,
      cargo: membro.cargo ?? '',
      cpf: membro.cpf ?? '',
      birthDate: membro.birthDate?.slice(0, 10) ?? '',
      endereco: membro.endereco ?? '',
      numeroEndereco: membro.numeroEndereco ?? '',
      telefone: membro.telefone ?? '',
    });
    setFotoMembro(membro.foto ?? '');
    setErro('');
    setDialogMembroAberto(true);
  };

  const excluirMembroComissao = async (membro: MembroComissao) => {
    setMembroExcluir(membro);
  };

  const confirmarExclusaoMembro = async () => {
    if (!equipe || !membroExcluir) return;
    setErro('');
    setSalvando(true);
    try {
      await api(`/equipes/${equipe.id}/comissao/${membroExcluir.id}`, { method: 'DELETE' });
      setMembrosComissao((atuais) => atuais.filter((atual) => atual.id !== membroExcluir.id));
      setRascunhosCategoria((atuais) => Object.fromEntries(Object.entries(atuais).map(([id, rascunho]) => [
        id,
        { ...rascunho, comissao: rascunho.comissao.filter((item) => item.membroId !== membroExcluir.id) },
      ])));
      setMembroExcluir(null);
      setMensagem('Integrante removido da comissão.');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const cadastrarAtleta = async () => {
    setErro('');
    if (novoAtleta.cpf.trim() && !validarCpf(novoAtleta.cpf)) {
      setErro('Informe um CPF válido.');
      return;
    }
    setSalvando(true);
    try {
      if (atletaEditandoId) {
        await api(`/atletas/${atletaEditandoId}`, {
          method: 'PUT',
          body: JSON.stringify({
            ...novoAtleta,
            cpf: novoAtleta.cpf.replace(/\D/g, ''),
            foto: fotoAtleta || null,
          }),
        });
        setAtletaDialogAberto(false);
        setAtletaEditandoId('');
        setNovoAtleta({
          name: '', numeroCamisa: '', birthDate: '', cpf: '', naturalidade: '',
          nomeMae: '', nomePai: '', telefoneContato: '', gender: '',
        });
        setFotoAtleta('');
        await carregar();
        setMensagem('Cadastro do atleta atualizado.');
        return;
      }
      const idsSalvos = equipe?.categoriasEquipe.map((item) => item.categoriaId).sort() ?? [];
      const idsSelecionados = [...categoriaIds].sort();
      if (equipe && JSON.stringify(idsSalvos) !== JSON.stringify(idsSelecionados)) {
        const categoriasSalvas = await api<CategoriaEquipe[]>(`/equipes/${equipe.id}/categorias`, {
          method: 'PUT',
          body: JSON.stringify({
            categorias: categoriaIds.map((id) => ({
              categoriaId: id,
              ...(rascunhosCategoria[id] ?? novoRascunhoCategoria()),
            })),
          }),
        });
        setEquipe((atual) => atual ? { ...atual, categoriasEquipe: categoriasSalvas } : atual);
      }
      const categoriaIdParaAtleta = categoriaIds.includes(categoriaAtivaId) ? categoriaAtivaId : undefined;
      const resultado = await api<{ atleta: Atleta; categoriasAssociadas: { id: string; nome: string; competicao: string }[] }>('/atletas', {
        method: 'POST',
        body: JSON.stringify({
          ...novoAtleta,
          cpf: novoAtleta.cpf.replace(/\D/g, ''),
          foto: fotoAtleta || null,
          categoriaId: categoriaIdParaAtleta,
        }),
      });
      setAtletaDialogAberto(false);
      setNovoAtleta({
        name: '',
        numeroCamisa: '',
        birthDate: '',
        cpf: '',
        naturalidade: '',
        nomeMae: '',
        nomePai: '',
        telefoneContato: '',
        gender: '',
      });
      setFotoAtleta('');
      setAtletas((atuais) => [...atuais, resultado.atleta].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')));
      const associadas = resultado.categoriasAssociadas ?? [];
      setRascunhosCategoria((atuais) => associadas.reduce((rascunhos, categoria) => ({
        ...rascunhos,
        [categoria.id]: {
          ...(rascunhos[categoria.id] ?? novoRascunhoCategoria()),
          atletaIds: [...new Set([...(rascunhos[categoria.id]?.atletaIds ?? []), resultado.atleta.id])],
        },
      }), atuais));
      setMensagem(associadas.length
        ? `Atleta cadastrado e associado automaticamente a: ${associadas.map(({ competicao, nome }) => `${competicao} · ${nome}`).join(', ')}.`
        : categoriaIdParaAtleta
          ? 'Atleta cadastrado e associado à categoria selecionada.'
          : 'Atleta cadastrado no elenco geral. Configure a faixa etária e a data de início da competição para associação automática.');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const abrirNovoAtleta = () => {
    setAtletaEditandoId('');
    setNovoAtleta({
      name: '', numeroCamisa: '', birthDate: '', cpf: '', naturalidade: '',
      nomeMae: '', nomePai: '', telefoneContato: '', gender: '',
    });
    setFotoAtleta('');
    setErro('');
    setAtletaDialogAberto(true);
  };

  const abrirEdicaoAtleta = (atleta: Atleta) => {
    setAtletaEditandoId(atleta.id);
    setNovoAtleta({
      name: atleta.name,
      numeroCamisa: atleta.numeroCamisa == null ? '' : String(atleta.numeroCamisa),
      birthDate: atleta.birthDate?.slice(0, 10) ?? '',
      cpf: atleta.cpf ?? '',
      naturalidade: atleta.naturalidade ?? '',
      nomeMae: atleta.nomeMae ?? '',
      nomePai: atleta.nomePai ?? '',
      telefoneContato: atleta.telefoneContato ?? '',
      gender: atleta.gender ?? '',
    });
    setFotoAtleta(atleta.foto ?? '');
    setErro('');
    setAtletaDialogAberto(true);
  };

  const excluirAtleta = async () => {
    if (!atletaExcluir) return;
    setErro('');
    setSalvando(true);
    try {
      await api(`/atletas/${atletaExcluir.id}`, { method: 'DELETE' });
      setAtletas((atuais) => atuais.filter((atual) => atual.id !== atletaExcluir.id));
      setRascunhosCategoria((atuais) => Object.fromEntries(Object.entries(atuais).map(([id, rascunho]) => [
        id,
        { ...rascunho, atletaIds: rascunho.atletaIds.filter((atletaId) => atletaId !== atletaExcluir.id) },
      ])));
      setAtletaExcluir(null);
      setMensagem('Atleta removido do elenco.');
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setSalvando(false);
    }
  };

  const categoriaAtiva = categorias.find((categoria) => categoria.id === categoriaAtivaId);
  const rascunhoAtivo = categoriaAtivaId
    ? rascunhosCategoria[categoriaAtivaId] ?? novoRascunhoCategoria()
    : null;
  const paginaAtual = pathname === '/equipe' ? 'inicio' : pathname.replace('/equipe/', '');
  const tituloPagina = TEAM_MENU.flatMap((section) => section.items).find((item) => item.path === pathname)?.label ?? 'Minha equipe';
  const competicoesDisponiveis = categorias.reduce<Array<{ id: string; nome: string; categorias: Categoria[] }>>((grupos, categoria) => {
    if (categoriaIds.includes(categoria.id)) return grupos;
    const grupo = grupos.find((item) => item.id === categoria.competicaoId);
    if (grupo) grupo.categorias.push(categoria);
    else grupos.push({ id: categoria.competicaoId, nome: categoria.competicao, categorias: [categoria] });
    return grupos;
  }, []);
  const gruposPagamento = (() => {
    const grupos = new Map<string, { id: string; nome: string; categorias: CategoriaEquipe[] }>();
    for (const participacao of equipe?.categoriasEquipe ?? []) {
      if (participacao.statusPagamento !== 'PENDENTE' || Number(participacao.valorInscricao) <= 0) continue;
      const competicaoId = participacao.categoria.competicao.id;
      const grupo = grupos.get(competicaoId) ?? {
        id: competicaoId,
        nome: participacao.categoria.competicao.nome,
        categorias: [],
      };
      grupo.categorias.push(participacao);
      grupos.set(competicaoId, grupo);
    }

    return [...grupos.values()].map((grupo) => {
      const pagamentosAbertos = [...new Map(
        grupo.categorias
          .flatMap((item) => item.pagamentosEquipe.map(({ pagamento }) => pagamento))
          .filter((pagamento) =>
            pagamento.status === 'PENDENTE' || pagamento.status === 'EM_PROCESSAMENTO')
          .map((pagamento) => [pagamento.id, pagamento]),
      ).values()];
      const idsCategorias = grupo.categorias.map((item) => item.id).sort();
      const checkoutDoGrupo = pagamentosAbertos.find((pagamento) =>
        JSON.stringify(pagamento.categoriasEquipe.map((item) => item.equipeCategoriaId).sort()) === JSON.stringify(idsCategorias));
      return { ...grupo, pagamentosAbertos, checkoutDoGrupo };
    });
  })();

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', background: '#f3f4f6' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (currentTheme) => currentTheme.zIndex.drawer + 1,
          background: '#0f172a',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <Toolbar sx={{ minHeight: 72, px: { xs: 1.5, sm: 3 } }}>
          {mobile && (
            <IconButton color="inherit" edge="start" onClick={() => setMobileMenuAberto(true)} aria-label="Abrir menu" sx={{ mr: 1 }}>
              <MenuRounded />
            </IconButton>
          )}
          <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 800, letterSpacing: 0.2, fontSize: { xs: 16, sm: 20 } }}>
            Portal do Esporte
            <Typography component="span" sx={{ ml: 1, opacity: 0.65, fontWeight: 500, fontSize: { xs: 12, sm: 14 } }}>Equipe</Typography>
          </Typography>
          {!mobile && <Button color="inherit" component={Link} to="/" startIcon={<OpenInNewRounded />} sx={{ textTransform: 'none', mr: 1 }}>Portal público</Button>}
          {mobile && <IconButton color="inherit" component={Link} to="/" aria-label="Abrir portal público"><OpenInNewRounded /></IconButton>}
          <Button color="inherit" onClick={() => { logout(); navigate('/login'); }} sx={{ textTransform: 'none', minWidth: 0, px: { xs: 1, sm: 2 } }}>Sair</Button>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: 272 }, flexShrink: { md: 0 } }} aria-label="Menu da equipe">
        <Drawer
          variant={mobile ? 'temporary' : 'permanent'}
          open={mobile ? mobileMenuAberto : true}
          onClose={() => setMobileMenuAberto(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            '& .MuiDrawer-paper': {
              width: 272,
              boxSizing: 'border-box',
              borderRight: '1px solid rgba(15,23,42,0.08)',
            },
          }}
        >
          <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#fff' }}>
            <Toolbar />
            {mobile && (
              <Box sx={{ position: 'absolute', right: 8, top: 16, zIndex: 1 }}>
                <IconButton onClick={() => setMobileMenuAberto(false)} aria-label="Fechar menu"><CloseRounded /></IconButton>
              </Box>
            )}
            <Box sx={{ px: 2.5, py: 2.5, borderBottom: '1px solid rgba(15,23,42,0.06)' }}>
              <Typography variant="caption" sx={{ color: '#0b6e4f', fontWeight: 800, letterSpacing: 1.6 }}>ÁREA DA EQUIPE</Typography>
              <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.5 }}>Portal do Esporte</Typography>
              {equipe && <Typography variant="body2" color="text.secondary" noWrap>{equipe.nome}</Typography>}
            </Box>
            <Box sx={{ flex: 1, overflowY: 'auto', py: 1.5 }}>
              {TEAM_MENU.map((section) => (
                <List
                  key={section.title}
                  dense
                  subheader={
                    <ListSubheader sx={{ bgcolor: 'transparent', px: 2.5, py: 0.5, lineHeight: 2.5, fontSize: 10, fontWeight: 800, color: '#94a3b8', letterSpacing: 1.2 }}>
                      {section.title}
                    </ListSubheader>
                  }
                  sx={{ px: 1.5, py: 0.5 }}
                >
                  {section.items.map((item) => (
                    <ListItemButton
                      key={item.path}
                      component={Link}
                      to={item.path}
                      selected={pathname === item.path}
                      onClick={() => setMobileMenuAberto(false)}
                      sx={{
                        borderRadius: 2.5,
                        mb: 0.4,
                        minHeight: 44,
                        '& .MuiListItemIcon-root': { minWidth: 38, color: 'inherit' },
                        '&.Mui-selected': {
                          color: '#0b6e4f',
                          background: 'linear-gradient(90deg, rgba(11,110,79,0.13), rgba(11,110,79,0.04))',
                          '&:hover': { background: 'rgba(11,110,79,0.15)' },
                        },
                        '&:hover': { background: 'rgba(15,23,42,0.045)' },
                      }}
                    >
                      <ListItemIcon>{item.icon}</ListItemIcon>
                      <ListItemText primary={item.label} primaryTypographyProps={{ fontWeight: pathname === item.path ? 750 : 600, fontSize: 14 }} />
                    </ListItemButton>
                  ))}
                </List>
              ))}
            </Box>
            <Box sx={{ p: 2, borderTop: '1px solid rgba(15,23,42,0.06)' }}>
              <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{user?.email}</Typography>
              <Typography variant="caption" color="text.secondary">Acesso da equipe</Typography>
            </Box>
          </Box>
        </Drawer>
      </Box>

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 1.5, sm: 3 } }}>
        <Toolbar />
        <Box sx={{ maxWidth: 1100, mx: 'auto', pt: 1 }}>
        <Typography variant="h4" fontWeight={800} gutterBottom>{tituloPagina}</Typography>
        {erro && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErro('')}>{erro}</Alert>}
        {mensagem && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setMensagem('')}>{mensagem}</Alert>}

        {paginaAtual === 'inicio' && <Card id="dados-equipe" sx={{ mb: 3, scrollMarginTop: 16 }}>
          <CardContent>
            <Typography variant="h6" fontWeight={700} gutterBottom>{equipe ? 'Dados da equipe' : 'Cadastre sua equipe'}</Typography>
            {equipe && !editandoEquipe ? (
              <Stack spacing={1}>
                <Typography variant="h5" fontWeight={800}>{equipe.nome}</Typography>
                <Typography color="text.secondary">
                  Gerencie competições, categorias, elenco, comissão e o campo principal da equipe pelo menu.
                </Typography>
                <Button onClick={() => setEditandoEquipe(true)} sx={{ alignSelf: 'flex-start', textTransform: 'none' }}>Editar equipe</Button>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap">
                  {TEAM_MENU[1].items.slice(0, 4).map((item) => (
                    <Button key={item.path} component={Link} to={item.path} variant="outlined" size="small" sx={{ textTransform: 'none' }}>
                      {item.label}
                    </Button>
                  ))}
                </Stack>
              </Stack>
            ) : (
              <Box component="form" onSubmit={salvarEquipe}>
                <Stack spacing={2}>
                  <TextField label="Nome da equipe" value={nomeEquipe} onChange={(e) => setNomeEquipe(e.target.value)} required />
                  {!equipe && (
                    <Typography variant="body2" color="text.secondary">
                      Após cadastrar a equipe, você poderá selecionar várias categorias e definir elenco e comissão para cada uma.
                    </Typography>
                  )}
                  <Button type="submit" variant="contained" disabled={salvando}>
                    {salvando ? 'Salvando…' : equipe ? 'Salvar alterações' : 'Cadastrar equipe'}
                  </Button>
                  {equipe && <Button onClick={() => setEditandoEquipe(false)} disabled={salvando}>Cancelar</Button>}
                </Stack>
              </Box>
            )}
          </CardContent>
        </Card>}

        {!equipe && paginaAtual !== 'inicio' && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Primeiro cadastre sua equipe na página Minha equipe para habilitar este cadastro.
            {' '}<Button component={Link} to="/equipe" size="small" sx={{ textTransform: 'none' }}>Ir para Minha equipe</Button>
          </Alert>
        )}

        {equipe && paginaAtual === 'campo' && (
          <Card id="localizacao-campo" sx={{ mb: 3, scrollMarginTop: 16 }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} gutterBottom>Campo principal da equipe</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Informe o endereço e marque o campo no mapa. A localização ficará disponível para as equipes visitantes na página pública da competição.
              </Typography>
              <Stack spacing={2}>
                <TextField
                  label="Endereço"
                  value={campo.endereco}
                  onChange={(event) => setCampo((atual) => ({ ...atual, endereco: event.target.value }))}
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="Número"
                    value={campo.numero}
                    onChange={(event) => setCampo((atual) => ({ ...atual, numero: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Complemento (opcional)"
                    value={campo.complemento}
                    onChange={(event) => setCampo((atual) => ({ ...atual, complemento: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Button variant="outlined" onClick={usarMinhaLocalizacao}>Usar minha localização</Button>
                  {posicaoCampo && <Button color="inherit" onClick={() => setPosicaoCampo(null)}>Remover marcador</Button>}
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  Clique no mapa para marcar o campo. Você pode ampliar e mover o mapa para encontrar o local.
                </Typography>
                <FieldLocationPicker position={posicaoCampo} onChange={(latitude, longitude) => setPosicaoCampo([latitude, longitude])} />
                {posicaoCampo && (
                  <Typography variant="caption" color="text.secondary">
                    Coordenadas: {posicaoCampo[0].toFixed(6)}, {posicaoCampo[1].toFixed(6)}
                  </Typography>
                )}
                <Button variant="contained" onClick={salvarLocalizacao} disabled={salvando} sx={{ alignSelf: 'flex-start' }}>
                  {salvando ? 'Salvando…' : 'Salvar localização'}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        )}

        {equipe && paginaAtual === 'categorias' && (
          <Card id="categorias" sx={{ mb: 3, scrollMarginTop: 16 }}>
            <CardContent>
              <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#0b6e4f', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5 }}>Competições e categorias</Typography>
                  <Typography color="text.secondary" sx={{ mt: 0.5 }}>Gerencie as categorias em que esta equipe participa.</Typography>
                </Box>
                <Button
                  variant="contained"
                  onClick={abrirNovaCategoria}
                  disabled={categorias.every((categoria) => categoriaIds.includes(categoria.id))}
                  sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}
                >
                  Nova participação
                </Button>
              </Box>
              <AdminDataTable
                rows={equipe.categoriasEquipe}
                columns={[
                  {
                    id: 'competicao',
                    label: 'Competição',
                    value: (item) => item.categoria.competicao.nome,
                  },
                  {
                    id: 'categoria',
                    label: 'Categoria',
                    value: (item) => item.categoria.nome,
                    render: (item) => (
                      <Stack>
                        <Typography fontWeight={700}>{item.categoria.nome}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {item.categoria.idadeMin != null || item.categoria.idadeMax != null
                            ? `${item.categoria.idadeMin ?? 'Sem mínimo'}–${item.categoria.idadeMax ?? 'Sem máximo'} anos`
                            : 'Faixa etária não definida'}
                        </Typography>
                      </Stack>
                    ),
                  },
                  {
                    id: 'taxa',
                    label: 'Taxa',
                    value: (item) => Number(item.valorInscricao),
                    align: 'right',
                    render: (item) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(Number(item.valorInscricao)),
                  },
                  {
                    id: 'pagamento',
                    label: 'Pagamento',
                    value: (item) => item.statusPagamento,
                    render: (item) => (
                      <Chip
                        size="small"
                        label={item.statusPagamento === 'PAGO' ? 'Pago' : item.statusPagamento === 'PENDENTE' ? 'Pendente' : 'Sem cobrança'}
                        color={item.statusPagamento === 'PAGO' ? 'success' : item.statusPagamento === 'PENDENTE' ? 'warning' : 'default'}
                      />
                    ),
                  },
                  { id: 'atletas', label: 'Atletas', value: (item) => item.atletas.length, align: 'center' },
                  {
                    id: 'acoes',
                    label: 'Ações',
                    value: () => '',
                    sortable: false,
                    align: 'right',
                    render: (item) => (
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        {item.statusPagamento === 'PENDENTE' && (() => {
                          const pagamentoAtivo = item.pagamentosEquipe
                            .map(({ pagamento }) => pagamento)
                            .find((pagamento) => pagamento.status === 'PENDENTE' || pagamento.status === 'EM_PROCESSAMENTO');
                          return pagamentoAtivo?.checkoutUrl
                            ? <Tooltip title="Continuar pagamento"><IconButton aria-label="Continuar pagamento" size="small" component="a" href={pagamentoAtivo.checkoutUrl} target="_blank" rel="noopener noreferrer"><OpenInNewRounded fontSize="small" /></IconButton></Tooltip>
                            : pagamentoAtivo
                              ? <Tooltip title="Pagamento sendo preparado"><span><IconButton aria-label="Pagamento sendo preparado" size="small" disabled><PaymentsRounded fontSize="small" /></IconButton></span></Tooltip>
                              : <Tooltip title="Pagar categoria"><IconButton aria-label="Pagar categoria" size="small" color="primary" disabled={pagando} onClick={() => void pagarCategoriasEquipe([item.id])}><PaymentsRounded fontSize="small" /></IconButton></Tooltip>;
                        })()}
                        <Tooltip title={item.pagamentosEquipe.length ? 'Não é possível alterar uma categoria com cobrança registrada.' : 'Alterar participação'}>
                          <span><IconButton aria-label="Alterar participação" size="small" disabled={item.pagamentosEquipe.length > 0} onClick={() => abrirEdicaoCategoria(item.categoriaId)}><EditRounded fontSize="small" /></IconButton></span>
                        </Tooltip>
                        <Tooltip title={item.pagamentosEquipe.length ? 'Não é possível remover uma categoria com cobrança registrada.' : 'Excluir participação'}>
                          <span><IconButton aria-label="Excluir participação" size="small" color="error" disabled={item.pagamentosEquipe.length > 0} onClick={() => setCategoriaExcluirId(item.categoriaId)}><DeleteOutlineRounded fontSize="small" /></IconButton></span>
                        </Tooltip>
                      </Stack>
                    ),
                  },
                ] as AdminTableColumn<CategoriaEquipe>[]}
                rowKey={(item) => item.id}
                title="Categorias cadastradas para a equipe"
                searchLabel="Buscar categoria"
                emptyMessage={categorias.length ? 'A equipe ainda não está vinculada a categorias.' : 'Nenhuma categoria disponível.'}
                minWidth={720}
              />
              <Alert severity="info" sx={{ mt: 2 }}>
                As taxas valem para novas participações. Categorias já cadastradas antes desta regra permanecem sem cobrança.
                Você pode pagar cada categoria separadamente ou agrupar as pendentes da mesma competição.
              </Alert>
              {gruposPagamento.length > 0 && (
                <Stack spacing={1.5} sx={{ mt: 3 }}>
                  <Typography variant="h6" fontWeight={800}>Pagamento por competição</Typography>
                  {gruposPagamento.map((grupo) => (
                    <Box key={grupo.id} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2 }}>
                      <Box>
                        <Typography fontWeight={700}>{grupo.nome}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {grupo.categorias.map((item) => item.categoria.nome).join(', ')} · Total {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                            grupo.categorias.reduce((total, item) => total + Number(item.valorInscricao), 0),
                          )}
                        </Typography>
                      </Box>
                      {grupo.checkoutDoGrupo?.checkoutUrl ? (
                        <Button component="a" href={grupo.checkoutDoGrupo.checkoutUrl} target="_blank" rel="noopener noreferrer" variant="contained">
                          Continuar pagamento de todas
                        </Button>
                      ) : grupo.pagamentosAbertos.length > 0 ? (
                        <Stack spacing={1} alignItems="flex-end">
                          <Typography variant="caption" color="text.secondary">
                            Conclua ou retome o checkout aberto antes de criar uma cobrança agrupada.
                          </Typography>
                          {grupo.pagamentosAbertos.map((pagamento) => pagamento.checkoutUrl && (
                            <Button key={pagamento.id} component="a" href={pagamento.checkoutUrl} target="_blank" rel="noopener noreferrer" size="small">
                              Continuar pagamento pendente
                            </Button>
                          ))}
                        </Stack>
                      ) : (
                        <Button
                          variant="contained"
                          disabled={pagando}
                          onClick={() => void pagarCategoriasEquipe(grupo.categorias.map((item) => item.id))}
                        >
                          Pagar todas desta competição
                        </Button>
                      )}
                    </Box>
                  ))}
                </Stack>
              )}
              <FormDialog
                open={dialogCategoriaAberto}
                title={categoriaEditandoId ? 'Alterar participação' : 'Nova participação'}
                erro={erro}
                onClose={() => setDialogCategoriaAberto(false)}
                onSubmit={salvarVinculoCategoria}
                submitLabel={salvando ? 'Salvando…' : categoriaEditandoId ? 'Salvar alterações' : 'Incluir categorias'}
              >
                {categoriaEditandoId ? (
                  <TextField
                    select
                    label="Competição · categoria"
                    value={categoriaFormIds[0] ?? ''}
                    onChange={(event) => setCategoriaFormIds([event.target.value])}
                    required
                  >
                    {categorias.filter((categoria) =>
                      !categoriaIds.includes(categoria.id) || categoria.id === categoriaEditandoId).map((categoria) => (
                      <MenuItem key={categoria.id} value={categoria.id}>
                        {categoria.competicao} · {categoria.nome} · {brl(categoria.valorInscricao)}
                        {categoria.idadeMin != null || categoria.idadeMax != null
                          ? ` · ${categoria.idadeMin ?? '—'}–${categoria.idadeMax ?? '—'} anos`
                          : ''}
                      </MenuItem>
                    ))}
                  </TextField>
                ) : (
                  <>
                    <Typography variant="body2" color="text.secondary">
                      Selecione uma ou mais categorias. Você pode escolher categorias de várias competições de uma só vez.
                    </Typography>
                    {competicoesDisponiveis.length ? competicoesDisponiveis.map((competicao) => (
                      <Box key={competicao.id} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, px: 2, py: 1 }}>
                        <Typography variant="subtitle2" fontWeight={700}>{competicao.nome}</Typography>
                        <FormGroup>
                          {competicao.categorias.map((categoria) => (
                            <FormControlLabel
                              key={categoria.id}
                              control={(
                                <Checkbox
                                  checked={categoriaFormIds.includes(categoria.id)}
                                  onChange={(event) => setCategoriaFormIds((atuais) => event.target.checked
                                    ? [...atuais, categoria.id]
                                    : atuais.filter((id) => id !== categoria.id))}
                                />
                              )}
                              label={`${categoria.nome} · ${brl(categoria.valorInscricao)}${categoria.idadeMin != null || categoria.idadeMax != null
                                ? ` · ${categoria.idadeMin ?? '—'}–${categoria.idadeMax ?? '—'} anos`
                                : ''}`}
                            />
                          ))}
                        </FormGroup>
                      </Box>
                    )) : (
                      <Typography variant="body2" color="text.secondary">
                        A equipe já está inscrita em todas as categorias disponíveis.
                      </Typography>
                    )}
                  </>
                )}
                {categoriaEditandoId && (
                  <Typography variant="body2" color="text.secondary">
                    Ao trocar a categoria, o elenco e as atribuições da comissão desta participação serão preservados.
                  </Typography>
                )}
              </FormDialog>
              <Dialog open={Boolean(categoriaExcluirId)} onClose={() => !salvando && setCategoriaExcluirId('')} maxWidth="xs" fullWidth>
                <DialogTitle>Excluir participação?</DialogTitle>
                <DialogContent>
                  <Typography color="text.secondary">
                    A equipe deixará de participar desta categoria. Os atletas continuarão cadastrados no elenco, mas os vínculos de elenco e comissão desta categoria serão removidos.
                  </Typography>
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                  <Button onClick={() => setCategoriaExcluirId('')} disabled={salvando}>Cancelar</Button>
                  <Button color="error" variant="contained" onClick={() => void excluirVinculoCategoria()} disabled={salvando}>
                    {salvando ? 'Excluindo…' : 'Excluir participação'}
                  </Button>
                </DialogActions>
              </Dialog>
            </CardContent>
          </Card>
        )}

        {equipe && paginaAtual === 'elenco' && (
          <Card id="elenco" sx={{ mb: 3, scrollMarginTop: 16 }}>
            <CardContent>
              <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#0b6e4f', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5 }}>Elenco da equipe</Typography>
                </Box>
                <Button
                  variant="contained"
                  onClick={abrirNovoAtleta}
                  sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}
                >
                  Novo atleta
                </Button>
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                A data de nascimento será comparada com as faixas etárias das categorias selecionadas, considerando o início de cada competição. O atleta será associado a todas as categorias compatíveis; sem faixa etária configurada, você poderá fazer a associação manual abaixo.
              </Typography>
              <AdminDataTable
                rows={atletas}
                columns={[
                  {
                    id: 'name',
                    label: 'Atleta',
                    value: (atleta) => atleta.name,
                    render: (atleta) => (
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar src={atleta.foto ?? undefined} alt={`Foto de ${atleta.name}`} sx={{ width: 40, height: 40 }}>
                          {atleta.name.slice(0, 1).toLocaleUpperCase('pt-BR')}
                        </Avatar>
                        <Typography fontWeight={700}>{atleta.name}</Typography>
                      </Stack>
                    ),
                  },
                  { id: 'numeroCamisa', label: 'Nº', value: (atleta) => atleta.numeroCamisa, align: 'center' },
                  {
                    id: 'birthDate',
                    label: 'Nascimento',
                    value: (atleta) => atleta.birthDate ? new Date(atleta.birthDate).getTime() : 0,
                    searchValue: (atleta) => atleta.birthDate ? new Date(atleta.birthDate).toLocaleDateString('pt-BR') : '',
                    render: (atleta) => atleta.birthDate ? formatarDataNascimento(atleta.birthDate) : '—',
                  },
                  {
                    id: 'acoes',
                    label: 'Ações',
                    value: () => '',
                    sortable: false,
                    align: 'right',
                    render: (atleta) => (
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Editar atleta"><IconButton aria-label={`Editar ${atleta.name}`} size="small" onClick={() => abrirEdicaoAtleta(atleta)}><EditRounded fontSize="small" /></IconButton></Tooltip>
                        <Tooltip title="Excluir atleta"><IconButton aria-label={`Excluir ${atleta.name}`} size="small" color="error" onClick={() => setAtletaExcluir(atleta)}><DeleteOutlineRounded fontSize="small" /></IconButton></Tooltip>
                      </Stack>
                    ),
                  },
                ] as AdminTableColumn<Atleta>[]}
                rowKey={(atleta) => atleta.id}
                title="Atletas cadastrados"
                searchLabel="Buscar atleta"
                emptyMessage="Nenhum atleta cadastrado."
                minWidth={720}
              />
              <FormDialog
                open={atletaDialogAberto}
                title={atletaEditandoId ? 'Alterar atleta' : 'Novo atleta'}
                erro={erro}
                onClose={() => setAtletaDialogAberto(false)}
                onSubmit={cadastrarAtleta}
                submitLabel={salvando ? 'Salvando…' : atletaEditandoId ? 'Salvar alterações' : 'Cadastrar atleta'}
              >
                <TextField
                  label="Nome completo"
                  value={novoAtleta.name}
                  onChange={(event) => setNovoAtleta((atual) => ({ ...atual, name: event.target.value }))}
                  required
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="Nº camisa"
                    type="number"
                    value={novoAtleta.numeroCamisa}
                    onChange={(event) => setNovoAtleta((atual) => ({ ...atual, numeroCamisa: event.target.value }))}
                    inputProps={{ min: 0, max: 999 }}
                    fullWidth
                  />
                  <TextField
                    label="Data de nascimento"
                    type="date"
                    value={novoAtleta.birthDate}
                    onChange={(event) => setNovoAtleta((atual) => ({ ...atual, birthDate: event.target.value }))}
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                  />
                  <TextField
                    select
                    label="Sexo"
                    value={novoAtleta.gender}
                    onChange={(event) => setNovoAtleta((atual) => ({ ...atual, gender: event.target.value }))}
                    fullWidth
                  >
                    <MenuItem value="">Não informado</MenuItem>
                    <MenuItem value="M">Masculino</MenuItem>
                    <MenuItem value="F">Feminino</MenuItem>
                  </TextField>
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="CPF"
                    value={novoAtleta.cpf}
                    onChange={(event) => setNovoAtleta((atual) => ({ ...atual, cpf: formatarCpf(event.target.value) }))}
                    inputProps={{ maxLength: 14, inputMode: 'numeric' }}
                    fullWidth
                  />
                  <TextField
                    label="Naturalidade"
                    value={novoAtleta.naturalidade}
                    onChange={(event) => setNovoAtleta((atual) => ({ ...atual, naturalidade: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="Telefone de contato"
                    type="tel"
                    value={novoAtleta.telefoneContato}
                    onChange={(event) => setNovoAtleta((atual) => ({ ...atual, telefoneContato: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Nome da mãe"
                    value={novoAtleta.nomeMae}
                    onChange={(event) => setNovoAtleta((atual) => ({ ...atual, nomeMae: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Nome do pai"
                    value={novoAtleta.nomePai}
                    onChange={(event) => setNovoAtleta((atual) => ({ ...atual, nomePai: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                  <Avatar src={fotoAtleta || undefined} alt="Prévia da foto do atleta" sx={{ width: 64, height: 64 }} />
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Button component="label" variant="outlined">
                        {fotoAtleta ? 'Trocar foto' : 'Enviar foto'}
                        <input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => selecionarImagem(event, setFotoAtleta)} />
                      </Button>
                      {fotoAtleta && <Button color="inherit" onClick={() => setFotoAtleta('')}>Remover foto</Button>}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">JPG, PNG ou WEBP · máximo 1 MB</Typography>
                  </Box>
                </Stack>
              </FormDialog>
              <Dialog open={Boolean(atletaExcluir)} onClose={() => !salvando && setAtletaExcluir(null)} maxWidth="xs" fullWidth>
                <DialogTitle>Excluir atleta?</DialogTitle>
                <DialogContent>
                  <Typography color="text.secondary">
                    O atleta <b>{atletaExcluir?.name}</b> será removido do elenco. Atletas vinculados a inscrições, súmulas ou classificações não podem ser excluídos.
                  </Typography>
                  {erro && <Alert severity="error" sx={{ mt: 2 }}>{erro}</Alert>}
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                  <Button onClick={() => setAtletaExcluir(null)} disabled={salvando}>Cancelar</Button>
                  <Button color="error" variant="contained" onClick={() => void excluirAtleta()} disabled={salvando}>
                    {salvando ? 'Excluindo…' : 'Excluir atleta'}
                  </Button>
                </DialogActions>
              </Dialog>
            </CardContent>
          </Card>
        )}

        {equipe && paginaAtual === 'comissao' && (
          <Card id="comissao" sx={{ mb: 3, scrollMarginTop: 16 }}>
            <CardContent>
              <Box sx={{ mb: 3, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
                <Box>
                  <Typography variant="caption" sx={{ color: '#0b6e4f', fontWeight: 800, letterSpacing: 1.5 }}>GESTÃO</Typography>
                  <Typography variant="h5" fontWeight={800} sx={{ mt: 0.5 }}>Comissão técnica</Typography>
                  <Typography color="text.secondary" sx={{ mt: 0.5 }}>Cadastre profissionais uma vez e atribua-os às categorias.</Typography>
                </Box>
                <Button
                  variant="contained"
                  onClick={abrirNovoMembro}
                  sx={{ borderRadius: 999, px: 2.5, py: 1.1, textTransform: 'none', fontWeight: 700 }}
                >
                  Novo integrante
                </Button>
              </Box>
              <AdminDataTable
                rows={membrosComissao}
                columns={[
                  {
                    id: 'nome',
                    label: 'Integrante',
                    value: (membro) => membro.nome,
                    render: (membro) => (
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar src={membro.foto ?? undefined} alt={`Foto de ${membro.nome}`} sx={{ width: 40, height: 40 }}>
                          {membro.nome.slice(0, 1).toLocaleUpperCase('pt-BR')}
                        </Avatar>
                        <Typography fontWeight={700}>{membro.nome}</Typography>
                      </Stack>
                    ),
                  },
                  { id: 'cargo', label: 'Cargo', value: (membro) => membro.cargo },
                  { id: 'cpf', label: 'CPF', value: (membro) => membro.cpf ? formatarCpf(membro.cpf) : '' },
                  { id: 'telefone', label: 'Telefone', value: (membro) => membro.telefone },
                  {
                    id: 'acoes',
                    label: 'Ações',
                    value: () => '',
                    sortable: false,
                    align: 'right',
                    render: (membro) => (
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Tooltip title="Editar integrante"><IconButton aria-label={`Editar ${membro.nome}`} size="small" onClick={() => editarMembroComissao(membro)}><EditRounded fontSize="small" /></IconButton></Tooltip>
                        <Tooltip title="Excluir integrante"><IconButton aria-label={`Excluir ${membro.nome}`} size="small" color="error" onClick={() => void excluirMembroComissao(membro)}><DeleteOutlineRounded fontSize="small" /></IconButton></Tooltip>
                      </Stack>
                    ),
                  },
                ] as AdminTableColumn<MembroComissao>[]}
                rowKey={(membro) => membro.id}
                title="Integrantes cadastrados"
                searchLabel="Buscar integrante"
                emptyMessage="Nenhum integrante da comissão cadastrado."
                minWidth={720}
              />
              <FormDialog
                open={dialogMembroAberto}
                title={membroEditandoId ? 'Alterar integrante' : 'Novo integrante'}
                erro={erro}
                onClose={() => setDialogMembroAberto(false)}
                onSubmit={salvarMembroComissao}
                submitLabel={salvando ? 'Salvando…' : membroEditandoId ? 'Salvar alterações' : 'Cadastrar integrante'}
              >
                <TextField
                  label="Nome completo"
                  value={formMembro.nome}
                  onChange={(event) => setFormMembro((atual) => ({ ...atual, nome: event.target.value }))}
                  required
                />
                <TextField
                  select
                  label="Cargo na comissão"
                  value={formMembro.cargo && !CARGOS_COMISSAO.includes(formMembro.cargo) ? 'Outro' : formMembro.cargo}
                  onChange={(event) => setFormMembro((atual) => ({ ...atual, cargo: event.target.value }))}
                >
                  <MenuItem value="">Selecione um cargo</MenuItem>
                  {CARGOS_COMISSAO.map((cargo) => <MenuItem key={cargo} value={cargo}>{cargo}</MenuItem>)}
                </TextField>
                {(formMembro.cargo === 'Outro' || (formMembro.cargo !== '' && !CARGOS_COMISSAO.includes(formMembro.cargo))) && (
                  <TextField
                    label="Informe o cargo"
                    value={formMembro.cargo === 'Outro' ? '' : formMembro.cargo}
                    onChange={(event) => setFormMembro((atual) => ({ ...atual, cargo: event.target.value || 'Outro' }))}
                    inputProps={{ maxLength: 80 }}
                    required
                  />
                )}
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="CPF"
                    value={formMembro.cpf}
                    onChange={(event) => setFormMembro((atual) => ({ ...atual, cpf: formatarCpf(event.target.value) }))}
                    inputProps={{ maxLength: 14, inputMode: 'numeric' }}
                    fullWidth
                  />
                  <TextField
                    label="Data de nascimento"
                    type="date"
                    value={formMembro.birthDate}
                    onChange={(event) => setFormMembro((atual) => ({ ...atual, birthDate: event.target.value }))}
                    InputLabelProps={{ shrink: true }}
                    fullWidth
                  />
                </Stack>
                <TextField
                  label="Endereço"
                  value={formMembro.endereco}
                  onChange={(event) => setFormMembro((atual) => ({ ...atual, endereco: event.target.value }))}
                />
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField
                    label="Número"
                    value={formMembro.numeroEndereco}
                    onChange={(event) => setFormMembro((atual) => ({ ...atual, numeroEndereco: event.target.value }))}
                    fullWidth
                  />
                  <TextField
                    label="Telefone"
                    type="tel"
                    value={formMembro.telefone}
                    onChange={(event) => setFormMembro((atual) => ({ ...atual, telefone: event.target.value }))}
                    fullWidth
                  />
                </Stack>
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                  <Avatar src={fotoMembro || undefined} alt="Prévia da foto do integrante" sx={{ width: 64, height: 64 }} />
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Button component="label" variant="outlined">
                        {fotoMembro ? 'Trocar foto' : 'Enviar foto'}
                        <input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => selecionarImagem(event, setFotoMembro)} />
                      </Button>
                      {fotoMembro && <Button color="inherit" onClick={() => setFotoMembro('')}>Remover foto</Button>}
                    </Stack>
                    <Typography variant="caption" color="text.secondary">JPG, PNG ou WEBP · máximo 1 MB</Typography>
                  </Box>
                </Stack>
              </FormDialog>
              <Dialog open={Boolean(membroExcluir)} onClose={() => !salvando && setMembroExcluir(null)} maxWidth="xs" fullWidth>
                <DialogTitle>Excluir integrante?</DialogTitle>
                <DialogContent>
                  <Typography color="text.secondary">
                    O integrante <b>{membroExcluir?.nome}</b> será removido da comissão e de todas as categorias.
                  </Typography>
                  {erro && <Alert severity="error" sx={{ mt: 2 }}>{erro}</Alert>}
                </DialogContent>
                <DialogActions sx={{ p: 2 }}>
                  <Button onClick={() => setMembroExcluir(null)} disabled={salvando}>Cancelar</Button>
                  <Button color="error" variant="contained" onClick={() => void confirmarExclusaoMembro()} disabled={salvando}>
                    {salvando ? 'Excluindo…' : 'Excluir integrante'}
                  </Button>
                </DialogActions>
              </Dialog>
            </CardContent>
          </Card>
        )}

        {equipe && categoriaIds.length > 0 && (paginaAtual === 'comissao' || paginaAtual === 'elenco') && (
          <Card id="configuracao-categoria" sx={{ mb: 3, scrollMarginTop: 16 }}>
            <CardContent>
              <Typography variant="h6" fontWeight={700} gutterBottom>
                {paginaAtual === 'comissao' ? 'Atribuir comissão à categoria' : 'Atletas nesta categoria'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {paginaAtual === 'comissao'
                  ? 'A mesma pessoa pode exercer funções diferentes em várias categorias.'
                  : 'As associações por idade são preenchidas automaticamente; ajuste manualmente a lista se necessário.'}
              </Typography>
              <Stack spacing={2}>
                <TextField
                  select
                  label="Categoria para configurar"
                  value={categoriaAtivaId}
                  onChange={(event) => {
                    setCategoriaAtivaId(event.target.value);
                    setCategoriasCopiarComissaoIds([]);
                  }}
                >
                  {categorias.filter((categoria) => categoriaIds.includes(categoria.id)).map((categoria) => (
                    <MenuItem key={categoria.id} value={categoria.id}>{categoria.competicao} · {categoria.nome}</MenuItem>
                  ))}
                </TextField>
                {categoriaAtiva && (categoriaAtiva.idadeMin != null || categoriaAtiva.idadeMax != null) && (
                  <Typography variant="caption" color="text.secondary">
                    Faixa automática: {categoriaAtiva.idadeMin ?? 'sem mínimo'} a {categoriaAtiva.idadeMax ?? 'sem máximo'} anos na data de início da competição.
                  </Typography>
                )}
                {paginaAtual === 'comissao' && categoriaAtiva && (
                  <Box sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                    <Typography variant="subtitle2" fontWeight={700}>Atribuir esta comissão a outras categorias</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                      A comissão e as funções da categoria selecionada serão copiadas. As atribuições atuais das categorias de destino serão substituídas.
                    </Typography>
                    {categorias.filter((categoria) => categoriaIds.includes(categoria.id) && categoria.id !== categoriaAtivaId).length ? (
                      <FormGroup sx={{ mt: 1 }}>
                        {categorias
                          .filter((categoria) => categoriaIds.includes(categoria.id) && categoria.id !== categoriaAtivaId)
                          .map((categoria) => (
                            <FormControlLabel
                              key={categoria.id}
                              control={(
                                <Checkbox
                                  checked={categoriasCopiarComissaoIds.includes(categoria.id)}
                                  onChange={(event) => setCategoriasCopiarComissaoIds((atuais) => event.target.checked
                                    ? [...atuais, categoria.id]
                                    : atuais.filter((id) => id !== categoria.id))}
                                />
                              )}
                              label={`${categoria.competicao} · ${categoria.nome}`}
                            />
                          ))}
                      </FormGroup>
                    ) : (
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                        Vincule a equipe a outra categoria para poder replicar a comissão.
                      </Typography>
                    )}
                    <Button
                      variant="outlined"
                      sx={{ mt: 1 }}
                      onClick={() => void copiarComissaoParaCategorias()}
                      disabled={salvando || !categoriasCopiarComissaoIds.length || !rascunhoAtivo?.comissao.length}
                    >
                      {salvando ? 'Salvando…' : 'Copiar comissão para selecionadas'}
                    </Button>
                  </Box>
                )}
                {rascunhoAtivo && categoriaAtivaId && (
                  <>
                    {paginaAtual === 'comissao' && (
                      <>
                        <Divider />
                        <Typography variant="subtitle1" fontWeight={700}>Comissão técnica nesta categoria</Typography>
                        {membrosComissao.length ? (
                          <Stack spacing={1}>
                            {membrosComissao.map((membro) => {
                              const atribuicao = rascunhoAtivo.comissao.find((item) => item.membroId === membro.id);
                              return (
                                <Box key={membro.id}>
                                  <FormControlLabel
                                    control={(
                                      <Checkbox
                                        checked={Boolean(atribuicao)}
                                        onChange={(event) => alterarRascunhoCategoria(categoriaAtivaId, {
                                          comissao: event.target.checked
                                            ? [...rascunhoAtivo.comissao, { membroId: membro.id, funcao: membro.cargo ?? '' }]
                                            : rascunhoAtivo.comissao.filter((item) => item.membroId !== membro.id),
                                        })}
                                      />
                                    )}
                                    label={membro.cargo ? `${membro.nome} · ${membro.cargo}` : membro.nome}
                                  />
                                  {atribuicao && (
                                    <TextField
                                      size="small"
                                      label="Função nesta categoria"
                                      value={atribuicao.funcao}
                                      onChange={(event) => alterarRascunhoCategoria(categoriaAtivaId, {
                                        comissao: rascunhoAtivo.comissao.map((item) =>
                                          item.membroId === membro.id ? { ...item, funcao: event.target.value } : item),
                                      })}
                                      sx={{ display: 'block', ml: 4, mb: 1, maxWidth: 360 }}
                                    />
                                  )}
                                </Box>
                              );
                            })}
                          </Stack>
                        ) : (
                          <Typography variant="body2" color="text.secondary">Cadastre integrantes para atribuí-los às categorias.</Typography>
                        )}
                      </>
                    )}
                    {paginaAtual === 'elenco' && (
                      <>
                    <Divider />
                    <Typography variant="subtitle1" fontWeight={700}>Atletas nesta categoria</Typography>
                    {atletas.length ? (
                      <FormGroup>
                        {atletas.map((atleta) => (
                          <FormControlLabel
                            key={atleta.id}
                            control={(
                              <Checkbox
                                checked={rascunhoAtivo.atletaIds.includes(atleta.id)}
                                onChange={(event) => alterarRascunhoCategoria(categoriaAtivaId, {
                                  atletaIds: event.target.checked
                                    ? [...new Set([...rascunhoAtivo.atletaIds, atleta.id])]
                                    : rascunhoAtivo.atletaIds.filter((id) => id !== atleta.id),
                                })}
                              />
                            )}
                            label={`${atleta.numeroCamisa != null ? `${atleta.numeroCamisa} · ` : ''}${atleta.name}`}
                          />
                        ))}
                      </FormGroup>
                    ) : (
                      <Typography variant="body2" color="text.secondary">Cadastre atletas no elenco para adicioná-los a esta categoria.</Typography>
                    )}
                      </>
                    )}
                    <Button variant="contained" onClick={salvarCategorias} disabled={salvando}>
                      {salvando ? 'Salvando…' : paginaAtual === 'comissao' ? 'Salvar atribuições da comissão' : 'Salvar elenco da categoria'}
                    </Button>
                  </>
                )}
              </Stack>
            </CardContent>
          </Card>
        )}

        {paginaAtual === 'resultados' && <Box id="resultados" sx={{ scrollMarginTop: 16 }}>
        <Typography variant="h5" fontWeight={800} gutterBottom>Resultados e eventos</Typography>
        {jogos.length === 0 ? (
          <Alert severity="info" sx={{ mb: 2 }}>Os resultados e eventos dos jogos da sua equipe aparecerão aqui após as súmulas serem registradas.</Alert>
        ) : (
          <Stack spacing={2}>
            {jogos.map((jogo) => (
              <Card key={jogo.id}>
                <CardContent>
                  <Typography variant="caption" color="text.secondary">
                    {jogo.competicao.nome} · {jogo.categoria.nome}
                    {jogo.dataHora ? ` · ${new Date(jogo.dataHora).toLocaleString('pt-BR')}` : ''}
                  </Typography>
                  <Typography variant="h6" fontWeight={700} sx={{ my: 1 }}>
                    {jogo.equipeA?.nome ?? '—'} {jogo.resultado ? `${jogo.resultado.placarA} × ${jogo.resultado.placarB}` : '×'} {jogo.equipeB?.nome ?? '—'}
                  </Typography>
                  <Stack spacing={0.5}>
                    {jogo.sumula?.gols.map((gol) => (
                      <Typography key={gol.id} variant="body2">
                        {gol.minuto}&apos; · {gol.tipo === 'OWN' ? 'Gol contra' : 'Gol'} · {gol.atleta.name}
                      </Typography>
                    ))}
                    {jogo.sumula?.cartoes.map((cartao) => (
                      <Typography key={cartao.id} variant="body2">
                        {cartao.minuto}&apos; · Cartão {cartao.tipo === 'AMARELO' ? 'amarelo' : 'vermelho'} · {cartao.atleta.name}
                      </Typography>
                    ))}
                  </Stack>
                  <Button component={Link} to={`/competicao/${jogo.competicao.id}`} size="small" sx={{ mt: 1, textTransform: 'none' }}>
                    Ver classificação e artilharia
                  </Button>
                </CardContent>
              </Card>
            ))}
          </Stack>
        )}
        </Box>}
        </Box>
      </Box>
    </Box>
  );
}
