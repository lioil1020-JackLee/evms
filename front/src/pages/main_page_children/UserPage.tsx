import {
   Box, Paper, IconButton, InputBase, Divider, Stack,
   Typography, ButtonBase, Avatar, useTheme
} from "@mui/material";
import { useEffect, useState } from "react";
import SearchIcon from '@mui/icons-material/Search';
import FilterListOutlinedIcon from '@mui/icons-material/FilterListOutlined';
import ArrowLeftIcon from '@mui/icons-material/ArrowLeft';
import ArrowRightIcon from '@mui/icons-material/ArrowRight';
import PersonIcon from '@mui/icons-material/Person';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { apiGet } from "../../public_functions/ApiFunctions";
import { UserData } from "../../interfaces";
import { UserDetailData } from "../../interfaces";
import UserPageSearchFilterMenu from "./user_page_components/UserPageSearchFilterMenu";
import UserPageAddUser from "./user_page_components/UserPageAddUser";
import UserPageDetailPage from "./user_page_components/UserPageDetailPage";
import { useKeyboard } from "../../public_components/KeyBoardContext";

const leftContentWidth: string = '85vh';
const containerHeight: string = '78vh';

export default function UserPage() {
   const [page, setPage] = useState<number>(0);
   const [twigger, setTwigger] = useState<number>(0);
   const [twigger2, setTwigger2] = useState<number>(0);
   const [userData, setUserData] = useState<UserData[] | undefined>([]);
   const [userDetailData, setUserDetailData] = useState<UserDetailData | undefined>(undefined);
   const [isEdit, setIsEdit] = useState<boolean>(false);
   const [selectedAccount, setSeletedAccount] = useState<string | null>(null);
   const [searchLabel, setSearchLabel] = useState<string>('');
   const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
   const [filterType, setFilterType] = useState<string>("Account");
   const [isAddingUser, setIsAddingUser] = useState<boolean>(false);
   const menuOpen = Boolean(menuAnchorEl);
   const rowsPerPage: number = 8;
   const filterQ = filterType;
   const searchHelpText: { [key: string]: string } = {
      Account: '帳號搜尋',
      Name: '姓名搜尋',
      CardId: '卡號搜尋',
   };
   const theme = useTheme();
   const { openKeyboard, inputValue } = useKeyboard();

   useEffect(() => {
      const getUserData = async () => {
         const url = 'administration/user';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token)
         setUserData(json);
      };
      getUserData();
   }, [twigger]);

   useEffect(() => {
      const getUserDetail = async () => {
         const url = 'administration/user/' + selectedAccount;
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         setUserDetailData(json);
      };
      if (selectedAccount) {
         getUserDetail();
      } else {
         setUserDetailData(undefined);
      }
   }, [selectedAccount, isEdit, twigger2]);

   const showingUserList = userData ?
      userData.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage) :
      [];

   const handleRefreshData = () => {
      setTwigger(prev => prev + 1)
   };

   const handleDetailRefresh = () => {
      setTwigger2(prev => prev + 1)
   }

   const handleSelectUser = (account: string | null) => {
      setSeletedAccount(account);
      setIsEdit(false);
      setIsAddingUser(false);
   };

   const handleOnEdit = () => {
      setIsEdit(true);
   };

   const handleEditClose = () => {
      setIsEdit(false);
   };

   const handleSearchLabelChange = (e: string) => {
      if (e === '') {
         const showAll = async () => {
            const url = 'administration/user';
            const token = localStorage.getItem('token');
            const json = await apiGet(url, token);
            setUserData(json);
         };
         showAll();
      }
      setSearchLabel(e);
   };

   const handleSearchSubmit = (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setPage(0);
      const userFilter = async (searchLabel: string) => {
         const url = 'administration/user/' + `?q=${filterQ}&like=${searchLabel}`;
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         setUserData(json);
      };
      const showAll = async () => {
         const url = 'administration/user';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         setUserData(json);
      };
      if (searchLabel) {
         userFilter(searchLabel);
      } else {
         showAll();
      }
   };

   const handleCleanSearchLabel = () => {
      setSearchLabel('');
      const showAll = async () => {
         const url = 'administration/user';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         setUserData(json);
      };
      showAll();
   };

   const handleOpenFilterMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
      setMenuAnchorEl(e.currentTarget);
   };

   const handleMenuClose = () => {
      setMenuAnchorEl(null);
   };

   const handleRadioChange = (event: React.ChangeEvent<HTMLInputElement>) => {
      setFilterType(event.target.value);
   };

   const handleAddingUser = () => {
      setIsAddingUser(true);
   };

   const handleAddClose = () => {
      setIsAddingUser(false);
   };

   return (
      <Stack direction={'row'} spacing={3} >

         {/*-----左邊欄位------*/}
         <Box
            component={Paper}
            p={3}
            elevation={5}
            sx={{
               height: containerHeight,
               position: 'relative',
               width: leftContentWidth,
               bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : '',
               backdropFilter: 'blur(20px)',
               boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)' : '0 3px 5px 2px rgba(155, 155, 155, .3)',
            }}
         >

            {/*-----搜索欄-----*/}
            <Paper
               component={'form'}
               onSubmit={handleSearchSubmit}
               sx={{
                  p: '2px 4px',
                  display: 'flex',
                  alignItems: 'center',
                  width: '100%',
                  height: 60,
                  border: theme.palette.mode === 'light' ? 1 : 0,
                  borderColor: 'divider'
               }}
            >
               <InputBase
                  sx={{ ml: 3, flex: 1 }}
                  placeholder={searchHelpText[filterType]}
                  value={searchLabel}
                  onChange={(e) => handleSearchLabelChange(e.target.value)}
                  onClick={() => {
                     if (openKeyboard) {
                        handleSearchLabelChange(inputValue)
                     }
                  }}
               />
               {searchLabel &&
                  <IconButton onClick={handleCleanSearchLabel} sx={{ p: '10px' }} >
                     <CloseRoundedIcon />
                  </IconButton>
               }
               <IconButton type="submit" sx={{ p: '10px' }} >
                  <SearchIcon />
               </IconButton>
               <Divider sx={{ height: 28, m: 0.5 }} orientation="vertical" />
               <IconButton color="primary" sx={{ p: '10px' }} onClick={handleOpenFilterMenu}>
                  <FilterListOutlinedIcon />
               </IconButton>
            </Paper>
            <UserPageSearchFilterMenu
               anchorEl={menuAnchorEl}
               open={menuOpen}
               filterType={filterType}
               handleClose={handleMenuClose}
               handleRadioChange={handleRadioChange}
            />

            {/*-----使用者列表-----*/}
            <Box height={'80%'} mt={2} sx={{ overflowY: 'auto' }}>
               <Stack component={'div'} direction={'column'} spacing={2} >
                  <Typography
                     component={'div'}
                     display={'flex'}
                     color={'darkbutton.light'}
                     px={3}
                     alignItems={'center'}
                  >
                     <PersonIcon fontSize="small" />
                     {`用戶列表人數(${userData ? userData.length : 0}筆)`}
                  </Typography>
                  {showingUserList.length === 0 ?
                     <Typography
                        variant="h5"
                        sx={{
                           color: 'darkbutton.light',
                           position: 'relative',
                           pt: '50%',
                           px: '40%'
                        }}>
                        無資料
                     </Typography>
                     :
                     showingUserList.map((user) => (
                        <Paper
                           key={user.Account}
                           component={ButtonBase}
                           onClick={() => handleSelectUser(user.Account)}
                           sx={{
                              width: '100%',
                              height: 50,
                              border: theme.palette.mode === 'light' ? 1 : 0,
                              borderColor: 'divider',
                              opacity: 0.9,
                              boxShadow: 2,
                              ':hover': {
                                 opacity: 1,
                                 boxShadow: 0,
                                 border: theme.palette.mode === 'light' ? 0.5 : 0,
                              }
                           }}
                        >
                           <Box
                              display={'flex'}
                              p={3}
                              width={'100%'}
                              alignItems={'center'}
                              justifyContent={'flex-start'}
                           >
                              <Typography mr={2} color={'primary'} >帳號:</Typography>
                              <Typography width={120} textAlign={'left'} >{user.Account}</Typography>
                              <Typography mr={2} color={'primary'} >姓名:</Typography>
                              <Typography>{user.Name}</Typography>
                           </Box>
                        </Paper>
                     ))}
               </Stack>
            </Box>

            {/*-----換頁按鈕-----*/}
            <Box
               display={'flex'}
               justifyContent={'space-between'}
               alignItems={'center'}
               sx={{
                  position: 'absolute',
                  bottom: 3,
                  left: '5%',
                  width: '90%'
               }}
            >
               <Box>
                  <IconButton
                     disabled={page === 0}
                     onClick={() => { setPage(prev => prev - 1) }}
                  >
                     <ArrowLeftIcon fontSize="large" />
                  </IconButton>
               </Box>
               <Typography>{page + 1}</Typography>
               <Box>
                  <IconButton
                     disabled={userData ? (page + 1) * rowsPerPage >= userData.length : true}
                     onClick={() => { setPage(prev => prev + 1) }}
                  >
                     <ArrowRightIcon fontSize="large" />
                  </IconButton>
               </Box>
            </Box>
         </Box>

         {/*-----右邊欄位-----*/}
         {isAddingUser ?
            ///新增使用者畫面
            <Box
               component={Paper}
               p={3}
               elevation={5}
               sx={{
                  height: containerHeight,
                  width: '100%',
                  overflowY: 'auto',
                  bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : '',
                  backdropFilter: 'blur(20px)',
                  boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)' : '0 3px 5px 2px rgba(155, 155, 155, .3)',
               }}
            >
               <div>
                  <Box
                     sx={{
                        height: 100,
                        bgcolor: theme.palette.mode === 'dark' ? 'darkbutton.dark' : 'primary.light',
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        px: 3
                     }}
                  >
                     <Box>
                        <IconButton onClick={handleAddClose} >
                           <CloseRoundedIcon color="error" />
                        </IconButton>
                     </Box>
                  </Box>
                  <Box px={6} sx={{ mt: -6 }} >
                     <Stack direction={'row'} spacing={3} alignItems={'center'} >
                        <Avatar
                           sx={{
                              width: 56,
                              height: 56,
                              color: theme.palette.mode === 'dark' ? '' : 'lightbutton.main',
                              bgcolor: theme.palette.mode === 'dark' ? '' : 'lightbutton.light'
                           }}
                        >
                           <PersonIcon fontSize="large" />
                        </Avatar>
                        <Typography variant="h5" color={theme.palette.mode === 'dark' ? 'inherit' : 'white'} >新增用戶</Typography>
                     </Stack>
                     <UserPageAddUser handleRefreshData={handleRefreshData} handleSelectUser={handleSelectUser} />
                  </Box>
               </div>
            </Box>
            :
            userDetailData ?
               ///使用者資料畫面
               <UserPageDetailPage
                  containerHeight={containerHeight}
                  userDetailData={userDetailData}
                  isEdit={isEdit}
                  handleRefreshData={handleRefreshData}
                  handleOnEdit={handleOnEdit}
                  handleEditClose={handleEditClose}
                  handleAddingUser={handleAddingUser}
                  handleSelectUser={handleSelectUser}
                  handleDetailRefresh={handleDetailRefresh}
               />
               :
               ///初始畫面
               <Box
                  component={Paper}
                  p={3}
                  sx={{
                     minHeight: containerHeight,
                     width: '100%',
                     boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)' : '0 3px 5px 2px rgba(155, 155, 155, .3)',
                  }}
               >
                  <Stack
                     direction={'column'}
                     spacing={25}
                     alignItems={'center'}
                     sx={{
                        width: '100%',
                        height: '100%',
                     }}
                  >
                     <Typography
                        variant="h5"
                        color={
                           theme.palette.mode === 'dark' ? 'darkbutton.light' : 'lightbutton.main'
                        }
                     >
                        點選左側用戶來取得詳細資訊 / 或是點擊下方按鈕新增用戶
                     </Typography>
                     <Box
                        component={ButtonBase}
                        onClick={handleAddingUser}
                        sx={{
                           border: 3,
                           color: theme.palette.mode === 'dark' ? 'darkbutton.main' : 'lightbutton.light',
                           borderColor: theme.palette.mode === 'dark' ? 'darkbutton.main' : 'lightbutton.light',
                           width: '50%',
                           height: '35%',
                           ':hover': {
                              bgcolor: theme.palette.mode === 'dark' ? 'darkbutton.main' : '#EDEEF2',
                              borderColor: theme.palette.mode === 'dark' ? 'darkbutton.light' : 'secondary.main',
                              '& .MuiTypography-root': {
                                 color: 'white'
                              }
                           }
                        }}
                     >
                        <Typography variant="h2" color={'darkbutton.light'} >+</Typography>
                     </Box>
                  </Stack>
               </Box>
         }
      </Stack>
   );
};