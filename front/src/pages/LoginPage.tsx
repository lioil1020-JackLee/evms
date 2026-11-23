import { Dispatch, SetStateAction, useEffect, useState } from 'react';
import { Button, Grid, Typography, TextField, Paper, Container, Stack, IconButton } from '@mui/material'
import { signIn } from '../public_functions/ApiFunctions';
import { useNavigate } from 'react-router-dom';
import CheckAnimation from '../public_components/CheckAnimation';
import TextAnimationDown from '../public_components/TextAnimationDown';
import { useKeyboard } from '../public_components/KeyBoardContext';
import KeyboardAltOutlinedIcon from '@mui/icons-material/KeyboardAltOutlined';

type MainPageProps = {
   setCheckAuth: Dispatch<SetStateAction<boolean>>;
};

export default function LoginPage({ setCheckAuth }: MainPageProps) {
   const [username, setUsername] = useState<string>('');
   const [password, setPassword] = useState<string>('');
   const [error, setError] = useState<boolean>(false);
   const [showLoginAnimation, setShowLoginAnimation] = useState<boolean>(false);
   const navigate = useNavigate();
   const { openKeyboard, toggleKeyboard, inputValue } = useKeyboard()


   useEffect(() => {
      localStorage.removeItem('token');
   }, []);

   const handleChange = (value: string, id: string) => {
      setError(false);
      if (id === 'username') {
         setUsername(value);
      } else {
         setPassword(value);
      }
   };

   const handleLoginSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (username && password) {
         setError(false);
      } else {
         setError(true);
      }
      const url = 'login'
      const loginResult = await signIn(url, username, password);
      if (loginResult) {
         if (loginResult === 'ok') {
            setCheckAuth(true);
            localStorage.setItem('userName', username);
            setShowLoginAnimation(true);
            setTimeout(() => navigate('/'), 2000);
         } else {
            setError(true);
         }
      }
   };

   return (
      <Container>
         <Grid container height={'90vh'} justifyContent={'center'} >
            <Grid
               item
               component={Paper}
               elevation={7}
               square
               sx={{
                  width: '370px',
                  height: '420px',
                  mt: '20vh',
               }}
            >
               <div style={{ padding: '40px' }} >
                  <Typography variant="h5" align="center" mt={2} mb={2} >
                     充電樁  EMS
                  </Typography>
                  {showLoginAnimation ?
                     <Stack
                        direction={'column'}
                        spacing={3}
                        justifyContent={'center'}
                        alignItems={'center'}
                        pt={3}
                     >
                        <CheckAnimation />
                        <TextAnimationDown
                           text="歡迎您"
                           fontSize="35px"
                           color="success.main"
                        />
                     </Stack>
                     :
                     <form
                        noValidate
                        onSubmit={handleLoginSubmit}
                        autoComplete={'off'}
                     >
                        <TextField
                           helperText={error && '帳號密碼錯誤'}
                           variant="outlined"
                           margin="normal"
                           required
                           fullWidth
                           id="username"
                           label="帳號"
                           name="username"
                           autoFocus
                           value={username}
                           onChange={
                              (e: React.ChangeEvent<HTMLInputElement>) => handleChange(e.target.value, 'username')
                           }
                           onClick={() => {
                              if(openKeyboard) {
                                 handleChange(inputValue, 'username')
                              }}
                           }
                        />
                        <TextField
                           helperText={error && '帳號密碼錯誤'}
                           variant="outlined"
                           margin="normal"
                           required
                           fullWidth
                           name="password"
                           label="密碼"
                           type="password"
                           id="password"
                           value={password}
                           onChange={
                              (e: React.ChangeEvent<HTMLInputElement>) => handleChange(e.target.value, 'password')
                           }
                           onClick={() => {
                              if(openKeyboard) {
                                 handleChange(inputValue, 'password')
                              }}
                           }
                        />
                        <Button
                           type="submit"
                           fullWidth
                           variant="contained"
                           color="primary"
                           style={{ marginTop: '20px' }}
                        >
                           登入
                        </Button>
                     </form>
                  }
                  <IconButton
                     sx={{ position: 'absolute', bottom: 10, right: 10}}
                     onClick={toggleKeyboard}
                  >
                     <KeyboardAltOutlinedIcon />
                  </IconButton>
               </div>
            </Grid>
         </Grid>
      </Container>
   );
};
