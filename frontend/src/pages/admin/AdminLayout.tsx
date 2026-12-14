import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Alert, AppBar, Box, Button, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon,
  ListItemText, ListSubheader, Toolbar, Typography, useMediaQuery, useTheme,
} from '@mui/material';
import AssessmentRounded from '@mui/icons-material/AssessmentRounded';
import AssignmentTurnedInRounded from '@mui/icons-material/AssignmentTurnedInRounded';
import BarChartRounded from '@mui/icons-material/BarChartRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import CategoryRounded from '@mui/icons-material/CategoryRounded';
import DashboardRounded from '@mui/icons-material/DashboardRounded';
import EmojiEventsRounded from '@mui/icons-material/EmojiEventsRounded';
import FactCheckRounded from '@mui/icons-material/FactCheckRounded';
import GroupsRounded from '@mui/icons-material/GroupsRounded';
import GavelRounded from '@mui/icons-material/GavelRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import MenuRounded from '@mui/icons-material/MenuRounded';
import MilitaryTechRounded from '@mui/icons-material/MilitaryTechRounded';
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded';
import PaymentsRounded from '@mui/icons-material/PaymentsRounded';
import PeopleAltRounded from '@mui/icons-material/PeopleAltRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import SportsSoccerRounded from '@mui/icons-material/SportsSoccerRounded';
import { useAuth } from '../../auth';
import { api, MODALIDADES } from '../../api';

const W = 272;
export const MENU = [
  ['Painel', ''], ['Página inicial', 'pagina-inicial'], ['Competições', 'competicoes'], ['Modalidades', 'modalidades'], ['Equipes', 'equipes'], ['Atletas', 'atletas'],
  ['Inscrições', 'inscricoes'], ['Pagamentos', 'pagamentos'], ['Jogos', 'jogos'], ['Arbitragem', 'arbitragem'],
  ['Súmulas', 'sumulas'], ['Resultados', 'resultados'], ['Ranking Plataforma', 'ranking'],
  ['Maiores Vencedores', 'maiores-vencedores'], ['Relatórios', 'relatorios'], ['Configurações', 'configuracoes'],
] as const;

const sections = [
  { title: 'INÍCIO', items: [['Painel', ''], ['Página inicial', 'pagina-inicial']] },
  { title: 'CADASTROS', items: [['Competições', 'competicoes'], ['Modalidades', 'modalidades'], ['Equipes', 'equipes'], ['Atletas', 'atletas'], ['Inscrições', 'inscricoes']] },
  { title: 'OPERAÇÃO', items: [['Jogos', 'jogos'], ['Arbitragem', 'arbitragem'], ['Súmulas', 'sumulas'], ['Resultados', 'resultados'], ['Pagamentos', 'pagamentos']] },
  { title: 'ANÁLISES', items: [['Ranking Plataforma', 'ranking'], ['Maiores Vencedores', 'maiores-vencedores'], ['Relatórios', 'relatorios']] },
  { title: 'SISTEMA', items: [['Configurações', 'configuracoes']] },
] as const;

const menuIcons: Record<string, React.ReactNode> = {
  Painel: <DashboardRounded />,
  'Página inicial': <HomeRounded />,
  Competições: <EmojiEventsRounded />,
  Modalidades: <CategoryRounded />,
  Equipes: <GroupsRounded />,
  Atletas: <PeopleAltRounded />,
  Inscrições: <AssignmentTurnedInRounded />,
  Pagamentos: <PaymentsRounded />,
  Jogos: <SportsSoccerRounded />,
  Arbitragem: <GavelRounded />,
  Súmulas: <FactCheckRounded />,
  Resultados: <AssessmentRounded />,
  'Ranking Plataforma': <BarChartRounded />,
  'Maiores Vencedores': <MilitaryTechRounded />,
  Relatórios: <AssessmentRounded />,
  Configurações: <SettingsRounded />,
};

export default function AdminLayout() {
  const { logout, user } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const theme = useTheme();
  const mobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [modalidades, setModalidades] = useState<{ chave: string; nome: string; icone: string; ativa: boolean }[]>([]);
  const [modalidadesCarregadas, setModalidadesCarregadas] = useState(false);
  const [modalidadeErro, setModalidadeErro] = useState('');
  useEffect(() => {
    api<{ chave: string; nome: string; icone: string; ativa: boolean }[]>('/modalidades')
      .then((items) => { setModalidades(items); setModalidadesCarregadas(true); })
      .catch((error) => setModalidadeErro((error as Error).message));
  }, []);
  const active = (p: string) => pathname === `/admin${p ? '/' + p : ''}`;

  const drawer = (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', bgcolor: '#fff' }}>
      <Toolbar />
      <Box sx={{ px: 2.5, py: 2.5, borderBottom: '1px solid rgba(15,23,42,0.06)' }}>
        <Typography variant="caption" sx={{ color: '#d61f3a', fontWeight: 800, letterSpacing: 1.6 }}>CENTRAL DE GESTÃO</Typography>
        <Typography variant="h6" sx={{ fontWeight: 800, mt: 0.5 }}>Portal do Esporte</Typography>
      </Box>
      <Box sx={{ flex: 1, overflowY: 'auto', py: 1.5 }}>
        {modalidadeErro && <Alert severity="error" sx={{ mx: 2, mb: 1, py: 0 }}>{modalidadeErro}</Alert>}
        {sections.map((section) => (
          <List
            key={section.title}
            dense
            subheader={<ListSubheader sx={{ position: 'static', bgcolor: 'transparent', px: 2.5, py: 0.5, lineHeight: 2.5, fontSize: 10, fontWeight: 800, color: '#94a3b8', letterSpacing: 1.2 }}>{section.title}</ListSubheader>}
            sx={{ px: 1.5, py: 0.5 }}
          >
            {section.items.map(([label, path]) => (
              <ListItemButton
                key={label}
                component={Link}
                to={`/admin${path ? '/' + path : ''}`}
                selected={active(path)}
                onClick={() => setMobileOpen(false)}
                sx={{
                  borderRadius: 2.5,
                  mb: 0.4,
                  minHeight: 44,
                  '& .MuiListItemIcon-root': { minWidth: 38, color: 'inherit' },
                  '&.Mui-selected': {
                    color: '#b91c35',
                    background: 'linear-gradient(90deg, rgba(214,31,58,0.12), rgba(214,31,58,0.04))',
                    '&:hover': { background: 'rgba(214,31,58,0.15)' },
                  },
                  '&:hover': { background: 'rgba(15,23,42,0.045)' },
                }}
              >
                <ListItemIcon>{menuIcons[label]}</ListItemIcon>
                <ListItemText primary={label} primaryTypographyProps={{ fontWeight: active(path) ? 750 : 600, fontSize: 14 }} />
              </ListItemButton>
            ))}
          </List>
        ))}
        <Divider sx={{ mx: 2, my: 1 }} />
        <List
          dense
          subheader={<ListSubheader sx={{ position: 'static', bgcolor: 'transparent', px: 2.5, py: 0.5, lineHeight: 2.5, fontSize: 10, fontWeight: 800, color: '#94a3b8', letterSpacing: 1.2 }}>MODALIDADES</ListSubheader>}
          sx={{ px: 1.5 }}
        >
          {(modalidadesCarregadas
            ? modalidades.filter((modalidade) => modalidade.ativa)
            : Object.values(MODALIDADES).map((modalidade) => ({ chave: '', nome: modalidade.label, icone: modalidade.icon, ativa: true }))
          ).map((modalidade) => (
            <ListItemButton
              key={modalidade.chave || modalidade.nome}
              component={Link}
              to="/admin/competicoes"
              onClick={() => setMobileOpen(false)}
              sx={{ pl: 2, borderRadius: 2.5, mb: 0.4, minHeight: 42 }}
            >
              <ListItemIcon sx={{ minWidth: 38, color: '#64748b' }}><Typography component="span" sx={{ fontSize: 17 }}>{modalidade.icone}</Typography></ListItemIcon>
              <ListItemText primary={modalidade.nome} primaryTypographyProps={{ fontWeight: 550, fontSize: 13 }} />
            </ListItemButton>
          ))}
        </List>
      </Box>
      <Box sx={{ p: 2, borderTop: '1px solid rgba(15,23,42,0.06)' }}>
        <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>{user?.email}</Typography>
        <Typography variant="caption" color="text.secondary">Administrador</Typography>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', background: '#f3f4f6' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (t) => t.zIndex.drawer + 1,
          background: '#0f172a',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <Toolbar sx={{ minHeight: 72, px: { xs: 1.5, sm: 3 } }}>
          {mobile && (
            <IconButton color="inherit" edge="start" onClick={() => setMobileOpen(true)} aria-label="Abrir menu" sx={{ mr: 1 }}>
              <MenuRounded />
            </IconButton>
          )}
          <Typography variant="h6" sx={{ flexGrow: 1, fontWeight: 800, letterSpacing: 0.2, fontSize: { xs: 16, sm: 20 } }}>
            Portal do Esporte
            <Typography component="span" sx={{ ml: 1, opacity: 0.65, fontWeight: 500, fontSize: { xs: 12, sm: 14 } }}>Administração</Typography>
          </Typography>
          {!mobile && <Button color="inherit" component={Link} to="/" startIcon={<OpenInNewRounded />} sx={{ textTransform: 'none', mr: 1 }}>Portal público</Button>}
          {mobile && <IconButton color="inherit" component={Link} to="/" aria-label="Abrir portal público"><OpenInNewRounded /></IconButton>}
          <Button color="inherit" onClick={() => { logout(); nav('/login'); }} sx={{ textTransform: 'none', minWidth: 0, px: { xs: 1, sm: 2 } }}>Sair</Button>
        </Toolbar>
      </AppBar>

      <Box component="nav" sx={{ width: { md: W }, flexShrink: { md: 0 } }} aria-label="Menu administrativo">
        <Drawer
          variant={mobile ? 'temporary' : 'permanent'}
          open={mobile ? mobileOpen : true}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            '& .MuiDrawer-paper': {
              width: W,
              boxSizing: 'border-box',
              borderRight: '1px solid rgba(15,23,42,0.08)',
            },
          }}
        >
          {mobile && (
            <Box sx={{ position: 'absolute', right: 8, top: 16, zIndex: 1 }}>
              <IconButton onClick={() => setMobileOpen(false)} aria-label="Fechar menu"><CloseRounded /></IconButton>
            </Box>
          )}
          {drawer}
        </Drawer>
      </Box>
      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 1.5, sm: 3 } }}>
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  );
}
