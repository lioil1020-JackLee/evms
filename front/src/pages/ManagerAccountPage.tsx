import React from "react";
import {
   Box, Container, Toolbar, Typography, Button,
   Stack, useMediaQuery, IconButton, useTheme
} from "@mui/material";
import { Link, Outlet } from "react-router-dom";
import HomeIcon from '@mui/icons-material/Home';
import LogoutOutlinedIcon from '@mui/icons-material/LogoutOutlined';
import AccountCircleIcon from '@mui/icons-material/AccountCircle';
import PublicMenu from "../public_components/PublicMenu";
import KeyboardAltOutlinedIcon from '@mui/icons-material/KeyboardAltOutlined';
import { useKeyboard } from "../public_components/KeyBoardContext";

const accountButtonMenuItem = [
   { icon: <LogoutOutlinedIcon />, label: '登出', nav: '/login' },
];

export default function ManagerAccountPage() {
   const [menuAnchorEl, setMenuAnchorEl] = React.useState<null | HTMLElement>(null);
   const [isShowHomeButton, setIsShowHomeButton] = React.useState(true);
   const menuOpen = Boolean(menuAnchorEl);
   const { toggleKeyboard } = useKeyboard();

   const theme = useTheme();
   const isSmallScreen = useMediaQuery(theme.breakpoints.down('lg'));

   const handleAccountButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
      setMenuAnchorEl(e.currentTarget);
   };

   const handleMenuClose = () => {
      setMenuAnchorEl(null);
   };

   const closeHomeButton = () => {
      setIsShowHomeButton(false);
   }

   return (
      <Box
         height={'100vh'}
         sx={{
            background: theme.palette.mode === 'dark' ?
               'linear-gradient(0deg, rgba(30,30,30,0.3) 10%, rgba(80,80,80,0.4) 50%, rgba(30,30,30,0.3) 90%)' :
               '',
         }}
      >
         <Box
            sx={{
               height: '310px',
               bgcolor: theme.palette.mode === 'dark' ? 'background.default' : 'lightbutton.light'
            }}
         >
            <Toolbar>
               {isSmallScreen &&
                  <IconButton component={Link} to={'/'} sx={{ mr: 2 }} >
                     <HomeIcon />
                  </IconButton>
               }
               {!isSmallScreen &&
                  <Box flexGrow={1} component={Stack} spacing={1} direction={'row'}>
                     <Link to={'/'}>
                        <Button
                           sx={{ display: isShowHomeButton ? '' : 'none' }}
                           variant="contained"
                           startIcon={<HomeIcon />}
                        >
                           回主畫面
                        </Button>
                     </Link>
                  </Box>
               }
               <Box>
                  <Button color="inherit" startIcon={<AccountCircleIcon />} onClick={e => handleAccountButtonClick(e)} sx={{ textTransform: 'none' }}>
                     {localStorage.getItem('userName')}
                  </Button>
                  <PublicMenu
                     open={menuOpen}
                     anchorEl={menuAnchorEl}
                     handleClose={handleMenuClose}
                     menuItemList={accountButtonMenuItem}
                  />
               </Box>
            </Toolbar>
         </Box>
         <Container maxWidth="md">
            <Box mt={isSmallScreen ? -30 : -25}>
               <Outlet context={closeHomeButton} />
            </Box>
         </Container>
         <IconButton sx={{ position: 'absolute', bottom: 10, right: 10}} onClick={toggleKeyboard}><KeyboardAltOutlinedIcon /></IconButton>
      </Box>
   );
}
