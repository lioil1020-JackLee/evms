import * as React from 'react';
import { styled, useTheme, Theme, CSSObject, Box, Toolbar, List,
  Typography, Divider, IconButton, ListItem, ListItemButton, Switch,
  ListItemIcon, ListItemText, Stack, useMediaQuery, Badge, Button, FormControlLabel
} from '@mui/material';
import MuiDrawer from '@mui/material/Drawer';
import MuiAppBar, { AppBarProps as MuiAppBarProps } from '@mui/material/AppBar';
import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import MonitorIcon from '@mui/icons-material/Monitor';
import BoltIcon from '@mui/icons-material/Bolt';
import HistoryIcon from '@mui/icons-material/History';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import PaidIcon from '@mui/icons-material/Paid';
import PersonIcon from '@mui/icons-material/Person';
import CreditCardIcon from '@mui/icons-material/CreditCard';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import MainPageTitleBar from './main_page_components/MainPageTitleBar';
import MainPageChargerAmount from './main_page_components/MainPageChargerAmount';
import PublicMenu from '../public_components/PublicMenu';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import NotificationsIcon from '@mui/icons-material/Notifications';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { StatusData } from '../interfaces';
import MainPagePublicMessage from './main_page_components/MainPagePublicMessage';
import Footer from './main_page_components/MainPageFooter';
import { ChargerDataProvider } from '../public_components/ChargerContext';
import { useMessage } from '../public_components/MessageContext';
import { FloorListProvider } from '../public_components/FloorListContext';
import everduraLogoWhite from '../images/everdura-logo-white.png'
import everduraLogoBlack from '../images/everdura-logo-black.png'
import { useKeyboard } from '../public_components/KeyBoardContext';
import KeyboardAltOutlinedIcon from '@mui/icons-material/KeyboardAltOutlined';

//深色模式切換開關樣式設定----
export const DarkModeSwitchElement = styled(Switch)(({ theme }) => ({
   width: 56,
   height: 30,
   padding: 7,
   '& .MuiSwitch-switchBase': {
     margin: 1,
     padding: 0,
     transform: 'translateX(6px)',
     '&.Mui-checked': {
       color: '#fff',
       transform: 'translateX(22px)',
       '& .MuiSwitch-thumb:before': {
         backgroundImage: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="20" width="20" viewBox="0 0 22 22"><path fill="${encodeURIComponent(
           '#fff',
         )}" d="M4.2 2.5l-.7 1.8-1.8.7 1.8.7.7 1.8.6-1.8L6.7 5l-1.9-.7-.6-1.8zm15 8.3a6.7 6.7 0 11-6.6-6.6 5.8 5.8 0 006.6 6.6z"/></svg>')`,
       },
       '& + .MuiSwitch-track': {
         opacity: 0.5,
         backgroundColor: theme.palette.mode === 'dark' ? '#8796A5' : '#aab4be',
       },
     },
   },
   '& .MuiSwitch-thumb': {
     backgroundColor: theme.palette.mode === 'dark' ? '#4F4C4C' : '#4F4C4C',
     width: 26,
     height: 26,
     '&:before': {
       content: "''",
       position: 'absolute',
       width: '100%',
       height: '100%',
       left: 0,
       top: 0,
       backgroundRepeat: 'no-repeat',
       backgroundPosition: 'center',
       backgroundImage: `url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" height="20" width="20" viewBox="0 0 20 20"><path fill="${encodeURIComponent(
         '#fff',
       )}" d="M9.305 1.667V3.75h1.389V1.667h-1.39zm-4.707 1.95l-.982.982L5.09 6.072l.982-.982-1.473-1.473zm10.802 0L13.927 5.09l.982.982 1.473-1.473-.982-.982zM10 5.139a4.872 4.872 0 00-4.862 4.86A4.872 4.872 0 0010 14.862 4.872 4.872 0 0014.86 10 4.872 4.872 0 0010 5.139zm0 1.389A3.462 3.462 0 0113.471 10a3.462 3.462 0 01-3.473 3.472A3.462 3.462 0 016.527 10 3.462 3.462 0 0110 6.528zM1.665 9.305v1.39h2.083v-1.39H1.666zm14.583 0v1.39h2.084v-1.39h-2.084zM5.09 13.928L3.616 15.4l.982.982 1.473-1.473-.982-.982zm9.82 0l-.982.982 1.473 1.473.982-.982-1.473-1.473zM9.305 16.25v2.083h1.389V16.25h-1.39z"/></svg>')`,
     },
   },
   '& .MuiSwitch-track': {
     opacity: 0.5,
     backgroundColor: theme.palette.mode === 'dark' ? '#8796A5' : '#aab4be',
     borderRadius: 20 / 2,
   },
 }));

const drawerWidth = 200;

const navLinkList = [
  { icon: <MonitorIcon/>, label: '主控台', nav: '/'},
  { icon: <PersonIcon />, label: '使用者', nav: '/user'},
  { icon: <CreditCardIcon />, label: '卡片管理', nav: '/card' },
  { icon: <BoltIcon />, label:'時間電價', nav: '/tou'},
  { icon: <PaidIcon />, label: '時段報表', nav: '/accounting' },
  { icon: <HistoryIcon />, label:'歷史紀錄', nav: '/history'},
  { icon: <FactCheckOutlinedIcon />, label: 'Modbus 對帳', nav: '/modbus-reconciliation' },
];

const accountButtonMenuItem = [
  { icon: <LogoutOutlinedIcon />, label:'登出', nav: '/login'},
  { icon: <span />, label:'修改密碼', nav: '/account/change_password'},
];

const openedMixin = (theme: Theme): CSSObject => ({
  width: drawerWidth,
  transition: theme.transitions.create('width', {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.enteringScreen,
  }),
  overflowX: 'hidden',
});

const closedMixin = (theme: Theme): CSSObject => ({
  transition: theme.transitions.create('width', {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  overflowX: 'hidden',
  width: `calc(${theme.spacing(7)} + 1px)`,
  [theme.breakpoints.up('sm')]: {
    width: `calc(${theme.spacing(8)} + 1px)`,
  },
});

const DrawerHeader = styled('div')(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  padding: theme.spacing(0, 1),
  // necessary for content to be below app bar
  ...theme.mixins.toolbar,
}));

const MainDrawerHeader = styled('div')(({ theme }) => ({
  alignItems: 'center',
  width: '100%',
  height: '40px',
  // necessary for content to be below app bar
  ...theme.mixins.toolbar,
}));

interface AppBarProps extends MuiAppBarProps {
  open?: boolean;
}

const AppBar = styled(MuiAppBar, {
  shouldForwardProp: (prop) => prop !== 'open',
})<AppBarProps>(({ theme, open }) => ({
  zIndex: theme.zIndex.drawer + 1,
  transition: theme.transitions.create(['width', 'margin'], {
    easing: theme.transitions.easing.sharp,
    duration: theme.transitions.duration.leavingScreen,
  }),
  ...(open && {
    marginLeft: drawerWidth,
    width: `calc(100% - ${drawerWidth}px)`,
    transition: theme.transitions.create(['width', 'margin'], {
      easing: theme.transitions.easing.sharp,
      duration: theme.transitions.duration.enteringScreen,
    }),
  }),
}));

const Drawer = styled(MuiDrawer, { shouldForwardProp: (prop) => prop !== 'open' })(
  ({ theme, open }) => ({
    width: drawerWidth,
    flexShrink: 0,
    whiteSpace: 'nowrap',
    boxSizing: 'border-box',
    ...(open && {
      ...openedMixin(theme),
      '& .MuiDrawer-paper': openedMixin(theme),
    }),
    ...(!open && {
      ...closedMixin(theme),
      '& .MuiDrawer-paper': closedMixin(theme),
    }),
  }),
);

interface MainPageProps {
  ColorModeContext: React.Context<ColorMode>;
}

type ColorMode = {
  toggleColorMode: () => void;
}

const wsUrl = new URL('/liveStatus/charger', window.location.href);
wsUrl.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';

export default function MainPage({ ColorModeContext }: MainPageProps ) {
  const theme = useTheme();
  const [open, setOpen] = React.useState<boolean>(false);
  const [menuAnchorEl, setMenuAnchorEl] = React.useState<null | HTMLElement>(null);
  const [notificationsContent, setNotificationsContent ] = React.useState<number>(0);
  const [statusData, setStatusData] = React.useState<StatusData[] | null>(null);
  const [messageOpen, setMessageOpen] = React.useState<boolean>(false);
  const menuOpen = Boolean(menuAnchorEl);
  const location = useLocation();
  const { messageList } = useMessage();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const colorMode = React.useContext(ColorModeContext);
  const { toggleKeyboard } = useKeyboard();

  React.useEffect(()=>{
    if (wsUrl) {
      const ws = new WebSocket(wsUrl);

      ws.onopen = () => {
         console.log('ws已連接');
      };

      ws.onmessage = (event) => {
         setStatusData(JSON.parse(event.data));
      };

      ws.onclose = (event) => {
         console.log('ws連線中斷', event);
      };

      ws.onerror = (error) => {
         console.log('ws錯誤', error);
      };

      return () => {
         ws.close();
      };
    }

  },[wsUrl]);

  React.useEffect(() => {
    setNotificationsContent(messageList.length);
  },[messageList]);


  const handleDrawerOpen = () => {
    setOpen(true);
  };

  const handleDrawerClose = () => {
    setOpen(false);
  };

  const handleAccountButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    setMenuAnchorEl(e.currentTarget);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const handleShowMessage = () => {
    setMessageOpen(!messageOpen);
  };

  const handleMessageClose = () => {
    setMessageOpen(false);
  };

  const handleChangeThemeMode = () => {
    colorMode.toggleColorMode();
  };

  return (
    <ChargerDataProvider>
      <FloorListProvider>
        <Box sx={{ display: 'flex' }} >
          {/*---------------------------------上方顯示欄--------------------------------*/}
          <AppBar position="fixed" open={open} >
            <Toolbar>
              <IconButton
                color="inherit"
                aria-label="open drawer"
                onClick={handleDrawerOpen}
                edge="start"
                sx={{
                  marginRight: 5,
                  ...(open && { display: 'none' }),
                }}
              >
                <MenuIcon />
              </IconButton>
              <Stack direction={'row'} spacing={1} component="div" flexGrow={1} >
                <Typography variant="h6" >充電樁</Typography>
                <Typography variant="h6" >EMS</Typography>
                {/* <Button onClick={handleChangeApiUrl} >更改url</Button> */}
              </Stack>
              <FormControlLabel
                label={theme.palette.mode === 'dark' ? '淺色模式' : '深色模式'}
                control={
                  <DarkModeSwitchElement
                    sx={{ m: 1 }}
                    onChange={handleChangeThemeMode}
                    checked={theme.palette.mode === 'light'}
                  />
                }
              />
              <Button
                onClick={e => handleAccountButtonClick(e)}
                startIcon={<AccountCircleIcon />}
                color='inherit'
                sx={{ textTransform: 'none' }}
              >
                {localStorage.getItem('userName')}
              </Button>
              <PublicMenu
                open={menuOpen}
                anchorEl={menuAnchorEl}
                handleClose={handleMenuClose}
                menuItemList={accountButtonMenuItem}
              />
            </Toolbar>
          </AppBar>
          {/*---------------------------------側邊導航列--------------------------------*/}
          <Drawer
            variant="permanent"
            open={open}
          >
            <DrawerHeader>
              <Box
                sx={{
                  mt: 1,
                  ml: 2.5,
                  width: '100%',
                  height: '55px',
                  backgroundImage: theme.palette.mode === 'dark' ?
                    `url(${everduraLogoWhite})`: `url(${everduraLogoBlack})`,
                  backgroundPosition: 'center',
                  backgroundRepeat: 'no-repeat',
                  backgroundSize: '220px 140px'
                }}
                component={'a'}
                href= "https://everdura.com.tw"
                target= "_blank"
                rel= "noopener noreferrer"

              />
              <IconButton onClick={handleDrawerClose}>
                {theme.direction === 'rtl' ? <ChevronRightIcon /> : <ChevronLeftIcon />}
              </IconButton>
            </DrawerHeader>
            <Divider />
            <List>
              {navLinkList.map((text, index) => (
                <ListItem key={text.label} disablePadding sx={{ display: 'block' }} >
                  <ListItemButton
                    component={Link}
                    to={index === 0 ? '/' : text.nav}
                    aria-label={text.label}
                    sx={{
                      minHeight: 48,
                      justifyContent: open ? 'initial' : 'center',
                      px: 2.5,
                    }}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 0,
                        mr: open ? 3 : 'auto',
                        justifyContent: 'center',
                      }}
                    >
                      {React.cloneElement(text.icon, {
                        color: text.nav === location.pathname ? 'primary': ''
                      })}
                    </ListItemIcon>
                    <ListItemText
                      primary={text.label}
                      sx={{
                        opacity: open ? 1 : 0,
                        textAlign: 'center',
                        color: text.nav === location.pathname ? 'primary.main': ''
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              ))}
            </List>
            <Divider />
            <Box sx={{ position: 'absolute', bottom: '7%', width: '100%' }} >
              <List>
                <ListItem disablePadding sx={{ display: 'block' }} >
                  <ListItemButton
                    sx={{
                      minHeight: 48,
                      justifyContent: open ? 'initial' : 'center',
                      px: 2.5,
                    }}
                    onClick={handleShowMessage}
                  >
                    <ListItemIcon
                      sx={{
                        minWidth: 0,
                        mr: open ? 3 : 'auto',
                        justifyContent: 'center',
                      }}
                    >
                      <Badge badgeContent={notificationsContent} color="error" >
                        <NotificationsIcon color="action" />
                      </Badge>
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        notificationsContent === 0 ?
                        '無通知':
                        `當前有${notificationsContent}則通知`
                      }
                      sx={{
                        opacity: open ? 1 : 0,
                        textAlign: 'center'
                      }}
                    />
                  </ListItemButton>
                </ListItem>
              </List>
              <Divider />
            </Box>
          </Drawer>
          {/*-----------------------------------主畫面----------------------------------*/}
          <Box
            component="main"
            sx={{
              width: '100%',
              minWidth: 0,
              p: 3,
              mt: '44px',
              background: theme.palette.mode === 'dark' ?
              'linear-gradient(0deg, rgba(30,30,30,0.3) 10%, rgba(80,80,80,0.4) 50%, rgba(30,30,30,0.3) 90%)':
              '',
              bgcolor: theme.palette.mode === 'dark' ? '' : 'rgba(244,245,250,1)'
            }}
          >
            <MainDrawerHeader sx={{ display: isSmallScreen ? 'block' : 'flex', position: 'sticky', top: '64px' }}>
              <MainPageTitleBar location={location} />
              <MainPageChargerAmount statusData={statusData} />
            </MainDrawerHeader>
            <Box>
              <Box
                sx={{
                  width: '100%',
                  height: '79vh',
                  overflow: 'auto'
                }}
              >
                <Outlet context={statusData} />
              </Box>
              <Footer />
              <MainPagePublicMessage
                open={messageOpen}
                handleClose={handleMessageClose}
              />
            </Box>
          </Box>
          <IconButton sx={{ position: 'absolute', bottom: 10, right: 10}} onClick={toggleKeyboard}><KeyboardAltOutlinedIcon /></IconButton>
        </Box>
      </FloorListProvider>
    </ChargerDataProvider>
  );
}
