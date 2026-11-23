import {
   Box, Stack, Typography, Stepper, Step, StepLabel,
   Divider, TextField, Button, styled, StepConnector,
   stepConnectorClasses, Paper, useTheme
} from "@mui/material";
import BuildIcon from '@mui/icons-material/Build';
import { FormEvent, useState } from "react";
import PasswordTextFiled from "../../public_components/PasswordTextField";
import CheckAnimation from "../../public_components/CheckAnimation";
import { apiPut, signIn } from "../../public_functions/ApiFunctions";
import { useAlert } from "../../public_components/AlertContext";
import TextAnimationDown from "../../public_components/TextAnimationDown";
import { Link } from "react-router-dom";
import { useOutletContext } from "react-router-dom";
import { useKeyboard } from "../../public_components/KeyBoardContext";

const steps = [
   '輸入帳號密碼',
   '輸入新密碼',
   '完成變更',
];

const QontoConnector = styled(StepConnector)(({ theme }) => ({
   [`&.${stepConnectorClasses.active}`]: {
      [`& .${stepConnectorClasses.line}`]: {
         borderColor: theme.palette.success.light,
      },
   },
   [`&.${stepConnectorClasses.completed}`]: {
      [`& .${stepConnectorClasses.line}`]: {
         borderColor: theme.palette.success.light,
      },
   },
   [`& .${stepConnectorClasses.line}`]: {
      borderColor: theme.palette.mode === 'dark' ? theme.palette.grey[800] : '#eaeaf0',
      borderTopWidth: 3,
      borderRadius: 1,
   },
}));


export default function ChangePasswordPage() {
   const [activeStep, setActiveStep] = useState<number>(0);
   const [account, setAccount] = useState<string>('');
   const [oldPassword, setOldPassword] = useState<string>('');
   const [error, setError] = useState<boolean>(false);
   const [reason, setReason] = useState<string>('');
   const [newPassword, setNewPassword] = useState<string>('');
   const [newPasswordCheck, setNewPasswordCheck] = useState<string>('');
   const { showError } = useAlert();
   const theme = useTheme();
   const closeHomeButton: () => void = useOutletContext();
   const { openKeyboard, inputValue } = useKeyboard();

   const handleChange = (e: string, type: string) => {
      setError(false);
      setReason('');
      if (type === 'a') {
         setAccount(e);
      } else {
         setOldPassword(e);
      }
   };

   const handleCheckAccount = (event: FormEvent) => {
      event.preventDefault();
      const checkAccount = async () => {
         const url = 'login';
         const resp = await signIn(url, account, oldPassword);
         if (resp === 'ok') {
            setActiveStep(prev => prev + 1);
         } else {
            setError(true);
            setReason('帳號密碼錯誤');
         }
      };
      if (account && oldPassword) {
         checkAccount();
      } else {
         setError(true);
         setReason('請輸入帳號密碼');
      }

   };

   const handleNewPasswordChange = (e: string, type: string) => {
      setError(false);
      setReason('');
      if (type === 'first') {
         setNewPassword(e);
      } else {
         setNewPasswordCheck(e);
      }
   };

   const handleNewPasswordSubmit = (event: FormEvent) => {
      event.preventDefault();
      const PostNewPassword = async () => {
         const url = 'administration/admin';
         const token = localStorage.getItem('token');
         const body = {
            OldPass: oldPassword,
            NewPass: newPassword
         };
         const json = await apiPut(url, token, body);
         if (json) {
            if (json.result === 'ok') {
               setActiveStep(prev => prev + 2)
               localStorage.removeItem('token')
               closeHomeButton()
            } else {
               setError(true);
               setReason('密碼無法使用')
            }
         } else {
            showError('資料上傳發生錯誤');
         }
      };

      if (/^[^\s]+$/.test(newPassword)) {
         if (newPassword === newPasswordCheck) {
            PostNewPassword();
         } else {
            setError(true);
            setReason('兩次密碼需相同');
         }
      } else {
         setError(true);
         setReason("密碼無效，不能包含空白字符");
      }

   };

   return (
      <Stack spacing={1}>
         <Box display={'flex'} alignItems={'center'}>
            <BuildIcon />
            <Typography variant="h6" color={theme.palette.mode === 'dark' ? 'white' : 'black'} ml={2}>
               修改密碼
            </Typography>
         </Box>

         <Box
            component={Paper}
            boxShadow={3}
            height={'70vh'}
            sx={{
               bgcolor: theme.palette.mode === 'dark' ? 'rgba(30,30,30,0.8)' : 'rgba(255,255,255,0.8)',
               backdropFilter: 'blur(20px)',
               boxShadow: theme.palette.mode === 'dark' ? '0 3px 5px 2px rgba(0, 0, 0, .3)': '0 3px 5px 2px rgba(155, 155, 155, .3)',
            }}
         >
            <Box sx={{ width: '100%', pt: 7, pb: 4 }}>
               <Stepper activeStep={activeStep} alternativeLabel connector={<QontoConnector />}>
                  {steps.map((label) => (
                     <Step key={label}>
                        <StepLabel
                           sx={{
                              '& .MuiStepIcon-root.Mui-completed': {
                                 color: 'success.light',
                              },
                           }}
                        >
                           {label}
                        </StepLabel>
                     </Step>
                  ))}
               </Stepper>
            </Box>
            <Divider />
            {activeStep === 0 &&
               <Box px={'10%'}>
                  <form noValidate onSubmit={handleCheckAccount} autoComplete={'off'}>
                     <TextField
                        label="帳號"
                        autoFocus
                        error={error}
                        helperText={reason}
                        fullWidth
                        required
                        value={account}
                        onChange={(e) => handleChange(e.target.value, 'a')}
                        onClick={() => {
                           if (openKeyboard) {
                              handleChange(inputValue, 'a')
                           }
                        }}
                        sx={{ mt: 8, mb: 5 }}
                     />
                     <PasswordTextFiled
                        label="原始密碼"
                        error={error}
                        helperText={reason}
                        fullWidth
                        type="password"
                        required
                        value={oldPassword}
                        onChange={(e) => handleChange(e.target.value, 'p')}
                        onClick={() => {
                           if (openKeyboard) {
                              handleChange(inputValue, 'p')
                           }
                        }}
                        sx={{ mb: 6 }}
                     />
                     <Button fullWidth variant="contained" type="submit">
                        確認
                     </Button>
                  </form>
               </Box>
            }
            {activeStep === 1 &&
               <Box px={'10%'}>
                  <Typography variant="h6" my={4}>
                     輸入新密碼
                  </Typography>
                  <form noValidate onSubmit={handleNewPasswordSubmit} autoComplete={'off'}>
                     <PasswordTextFiled
                        label="新密碼"
                        autoFocus
                        error={error}
                        helperText={reason}
                        fullWidth
                        type="password"
                        required
                        value={newPassword}
                        onChange={(e) => handleNewPasswordChange(e.target.value, 'first')}
                        onClick={() => {
                           if (openKeyboard) {
                              handleNewPasswordChange(inputValue, 'first')
                           }
                        }}
                        sx={{ mb: 5 }}
                     />
                     <PasswordTextFiled
                        label="確認密碼"
                        error={error}
                        helperText={reason}
                        fullWidth
                        type="password"
                        required
                        value={newPasswordCheck}
                        onChange={(e) => handleNewPasswordChange(e.target.value, 'second')}
                        onClick={() => {
                           if (openKeyboard) {
                              handleNewPasswordChange(inputValue, 'second')
                           }
                        }}
                        sx={{ mb: 6 }}
                     />
                     <Button fullWidth variant="contained" type="submit">
                        送出
                     </Button>
                  </form>
               </Box>
            }
            {activeStep >= 3 &&
               <Box px={'10%'}>
                  <Box my={10} display={'flex'} justifyContent={'center'} alignItems={'center'} >
                     <CheckAnimation />
                     <TextAnimationDown
                        text="密碼修改成功"
                        fontSize="30px"
                        color="success.main"
                     />
                  </Box>
                  <Box component={Link} to="/login">
                     <Button
                        fullWidth
                        variant="contained"
                     >
                        完成
                     </Button>
                  </Box>
               </Box>
            }
         </Box>
      </Stack>
   );
}
