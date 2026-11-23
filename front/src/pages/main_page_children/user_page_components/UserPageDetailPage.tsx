import {
   Box, Paper, ButtonGroup, IconButton, Stack, Avatar,
   Typography, Divider, TextField, Button, useTheme
} from "@mui/material";
import SaveOutlinedIcon from '@mui/icons-material/SaveOutlined';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import PersonIcon from '@mui/icons-material/Person';
import { UserDetailData } from "../../../interfaces";
import { apiDelete, apiPut } from "../../../public_functions/ApiFunctions";
import UserPageToolButton from "./UserPageToolButton";
import { useEffect, useState } from "react";
import { useAlert } from "../../../public_components/AlertContext";
import UserPageLineDialog from "./UserPageLineDialog";
import { formatToTaiwanTime } from "../../../public_functions/FormatToTaiwanTime";
import { useKeyboard } from "../../../public_components/KeyBoardContext";

const detailItemList = [
   { eng: 'Name', label: '姓名', edit: 'yes', type: 'string' },
   { eng: 'Phone', label: '電話號碼', edit: 'yes', type: 'string'  },
   { eng: 'CardId', label: '卡片ID', edit: 'yes', type: 'string'  },
   { eng: 'Balance', label: '卡片餘額', edit: 'no', type: 'number'  },
   { eng: 'LineUid', label: 'LINE綁定', edit: 'no', type: 'string'  },
   { eng: 'Email', label: '電子信箱', edit: 'yes', type: 'string'  },
   { eng: 'Address', label: '地址', edit: 'yes', type: 'string'  },
   { eng: 'Note', label: '註記', edit: 'yes', type: 'string'  },
   { eng: 'Deactive', label: '停用', edit: 'yes', type: 'number'  },
   { eng: 'PricingRate', label: '費率', edit: 'yes', type: 'number'  },
] as const;

interface UserPageDetailPagePorps {
   containerHeight: string;
   userDetailData: UserDetailData
   isEdit: boolean;
   handleRefreshData: () => void;
   handleOnEdit: () => void;
   handleEditClose: () => void;
   handleAddingUser: () => void;
   handleDetailRefresh: () => void;
   handleSelectUser: (account: string | null) => void;
}

function removeKeys(obj: { [key: string]: any }, keysToRemove: string[]): { [key: string]: any } {
   let newObj = { ...obj };
   for (let key of keysToRemove) {
     delete newObj[key];
   }
   return newObj;
}

export default function UserPageDetailPage ({
   containerHeight, userDetailData, isEdit, handleRefreshData, handleOnEdit, handleEditClose, handleAddingUser,
   handleSelectUser, handleDetailRefresh
}: UserPageDetailPagePorps ) {
   const [editUserDetailData, setEditUserDetailData] = useState<UserDetailData>(userDetailData);
   const { showAlert, showError } = useAlert();
   const [isDeleting, setIsDeleting] = useState<boolean>(false);
   const [dialogOpen, setDialogOpen] = useState<boolean>(false);
   const [emailError, setEmailError] = useState<boolean>(false);
   const [cardError, setCardError] = useState<boolean>(false);
   const [phoneError, setPhoneError] = useState<boolean>(false);
   const theme = useTheme();
   const { openKeyboard, inputValue } = useKeyboard();

   useEffect(() => {
      setEditUserDetailData(userDetailData);
   },[userDetailData]);

   const handleEditSave = () => {
      const putUserDetailData = async () => {
         const body = removeKeys(editUserDetailData, ['UserId', 'Permission', 'LastUpdate']);
         const url = 'administration/user';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, body);
         if (json.result === 'ok') {
            showAlert('用戶資料儲存成功!');
            handleEditClose();
            handleDetailRefresh();
         }
      };
      putUserDetailData();
   };

   const handleChange = (value: any, key: string) => {
      const emailRegex = /^\S+@\S+\.\S+$/;
      const cardRegex = /^[A-F0-9]{8}$/;
      const phoneRegex = /^09\d{2}-?\d{3}-?\d{3}$/;
      if (key === 'Email') {
         if (emailRegex.test(value) || value === '') {
            setEmailError(false);
         } else {
            setEmailError(true);
         }
      }
      if (key === 'CardId') {
         if (cardRegex.test(value)) {
            setCardError(false);
         } else {
            setCardError(true);
         }
      }
      if (key === 'Phone') {
         if (phoneRegex.test(value) || value === '') {
            setPhoneError(false);
         } else {
            setPhoneError(true);
         }
      }
      setEditUserDetailData(prevState => ({
         ...prevState,
         [key]: value
      }));
   };

   const handleOnDelete = () => {
      setIsDeleting(true);
   };

   const handleDeleteClose = () => {
      setIsDeleting(false);
   };

   const handleDelete = () => {
      const deleteUser = async () => {
         const url = 'administration/user/'+ userDetailData.Account;
         const token = localStorage.getItem('token');
         const json = await apiDelete(url, token);
         if (json.result === 'ok') {
            handleRefreshData();
            handleSelectUser(null);
            showAlert(`${userDetailData.Account}用戶資料已刪除!`);
         } else {
            showError(json.reason);
         }
      };
      deleteUser();
      handleDeleteClose();
   };

   const handleDialogOpen = () => {
      setDialogOpen(true);
   };

   const handleDialogClose = () => {
      setDialogOpen(false);
   };

   const handleClose = () => {
      handleEditClose();
      setEmailError(false);
      setCardError(false);
      setPhoneError(false);
   };

   const handleHelperText = (name: string) => {
      if (name === 'Email' && emailError) {
         return '信箱格式錯誤'
      }
      if (name === 'CardId' && cardError) {
         return '卡號格式錯誤'
      }
      if (name === 'Phone' && phoneError) {
         return '手機號碼錯誤'
      }
      return ''
   };

   return (
      <Box
         component={Paper}
         p={3}
         elevation={5}
         sx={{
            position: 'relative',
            height: containerHeight,
            width: '100%',
            overflowY: 'auto',
            bgcolor: theme.palette.mode === 'dark' ? 'rgba(0,0,0,0.3)' : '',
            backdropFilter: 'blur(20px)',
            boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)': '0 3px 5px 2px rgba(155, 155, 155, .3)',
         }}
         >
         <Box
            sx={{
               borderRadius: '15px',
               position: 'absolute',
               top: '40%',
               left: '40%',
               width: '250px',
               height: '110px',
               zIndex: 1000,
               display: isDeleting ? 'flex': 'none',
               textAlign: 'center',
               alignItems: 'center',
            }}
         >
            <Box>
               <Typography mb={2} variant="h6" >確定要刪除此用戶?</Typography>
               <ButtonGroup>
                  <Button variant="outlined" onClick={handleDelete} >確認</Button>
                  <Button variant="outlined" color="error" onClick={handleDeleteClose} >取消</Button>
               </ButtonGroup>
            </Box>
         </Box>
         <Box sx={{ opacity: isDeleting ? '0.2': '1' }} >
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
                  {isEdit ?
                     <ButtonGroup>
                        <Box>
                           <IconButton
                              onClick={handleEditSave}
                              disabled={emailError || cardError || phoneError}
                           >
                              <SaveOutlinedIcon
                                 sx={{
                                    color: theme.palette.mode === 'dark' ? 'success.main' : 'success.main'
                                 }}
                              />
                           </IconButton>
                        </Box>
                        <IconButton onClick={handleClose} >
                           <CloseRoundedIcon
                              sx={{
                                 color: theme.palette.mode === 'dark' ? 'error.main' : 'error.main'
                              }}
                           />
                        </IconButton>
                     </ButtonGroup>
                     : isDeleting ?
                        <></>
                        :
                        <UserPageToolButton
                           handleOnEdit={handleOnEdit}
                           handleAddingUser={handleAddingUser}
                           handleOnDelete={handleOnDelete}
                           handleDialogOpen={handleDialogOpen}
                        />
                  }
               </Box>
            </Box>
            <Box
               px={6}
               sx={{ mt: -6 }}
               onDoubleClick={() => {
                  if (!isDeleting) {
                     handleOnEdit();
                  }
               }}
            >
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
                  <Typography variant="h5" color={theme.palette.mode === 'dark' ? 'inherit' : 'white'} >{userDetailData.Account}</Typography>
               </Stack>
               {/*-----用戶資訊欄-----*/}
               <Stack
                  direction={'column'}
                  spacing={2}
                  mt={3}
                  mx={10}
               >
                  {detailItemList.map((item, index) => (
                     <Box key={index}>
                        <Typography component={'div'} display={'flex'} alignItems={'center'} >
                           <Typography
                              variant="subtitle1"
                              color={'secondary'}
                              mr={2}
                              fontWeight={'bold'}
                           >
                              {`${item.label}:`}
                           </Typography>
                           {isEdit && item.edit === 'yes' ?
                              <TextField
                                 autoComplete="off"
                                 helperText={handleHelperText(item.eng)}
                                 size="small"
                                 type={ item.type === 'number' ? 'number' : 'text' }
                                 sx={{
                                    '& .MuiOutlinedInput-root': {
                                       height: '35px',
                                       width: '350px',
                                       bgcolor: 'darkbutton.dark'
                                    },
                                    '& .MuiOutlinedInput-input': {
                                       padding: '10px 14px',
                                    }
                                 }}
                                 value={editUserDetailData[item.eng] !== null ? editUserDetailData[item.eng] : ''}
                                 onChange={(e) => handleChange(e.target.value, item.eng)}
                                 onClick={() => {
                                    if (openKeyboard) {
                                       handleChange(inputValue, item.eng)
                                    }
                                 }}
                              />
                              :
                              <Typography  variant="subtitle1" >
                                 {item.eng === 'LineUid' ?
                                    userDetailData[item.eng] === null ? '未綁定' : '已綁定' :
                                    userDetailData[item.eng]
                                 }
                              </Typography>
                           }
                        </Typography>
                        <Divider />
                     </Box>
                  ))}
                  <Typography textAlign={'right'} color="darkbutton.light">
                     更新時間:{formatToTaiwanTime(userDetailData.LastUpdate)}
                  </Typography>
               </Stack>
            </Box>
         </Box>
         <UserPageLineDialog
            open={dialogOpen}
            handleClose={handleDialogClose}
            userData={editUserDetailData}
            handleChangeUid={handleChange}
            handleEditSave={handleEditSave}
            handleDetailRefresh={handleDetailRefresh}
         />
      </Box>
   );
};
