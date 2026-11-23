import { Box, Button, Paper, Typography, InputBase, Stack, Chip, Divider, useTheme } from "@mui/material";
import Tab from '@mui/material/Tab';
import TabContext from '@mui/lab/TabContext';
import TabList from '@mui/lab/TabList';
import TabPanel from '@mui/lab/TabPanel';
import ReplyIcon from '@mui/icons-material/Reply';
import { useState } from "react";
import CardPageHistory from "./CardPageHistory";
import { apiPut } from "../../../public_functions/ApiFunctions";
import CheckAnimation from "../../../public_components/CheckAnimation";
import { getCurrentDate, getCurrentTime } from "../../../public_functions/CurrentTime";
import { useKeyboard } from "../../../public_components/KeyBoardContext";

interface CardPageActionStepProps {
   cardData: {
      Name: string;
      CardId: string;
      Balance: number;
      Account: string;
   };
   handleBackToHome: () => void;
   handleRefresh: () => void;
}

export default function CardPageInfo ({ cardData, handleBackToHome, handleRefresh }: CardPageActionStepProps) {
   const [value, setValue] = useState('1');
   const [increaseValue, setIncreaseValue] = useState<string>('');
   const [increaseStep, setIncreaseStep] = useState<number>(0);
   const [reduceValue, setReduceValue] = useState<string>('');
   const [reduceStep, setReduceStep] = useState<number>(0);
   const [nowDate, setNowDate] = useState<string>('');
   const [nowTime, setNowTime] = useState<string>('');
   const theme = useTheme();
   const { openKeyboard, inputValue } = useKeyboard();

   const handleChange = (event: React.SyntheticEvent, newValue: string) => {
     setValue(newValue);
     setIncreaseValue('');
     setReduceValue('');
     setIncreaseStep(0);
     setReduceStep(0);
   };

   const handleInputChange = (value: string, name: string) => {
      if (parseFloat(value) > 0) {
         if (name === 'increase') {
            setIncreaseValue(value);
         } else {
            setReduceValue(value);
         }
      } else {
         if (name === 'increase') {
            setIncreaseValue('');
         } else {
            setReduceValue('');
         }
      }
   };

   const handleQuickChangeIncreaseValue = (value: string) => {
      setIncreaseValue(value);
   };

   const handleNextStep = (type: string) => {
      if (type === 'increase') {
         setIncreaseStep(prev => prev + 1);
      } else {
         setReduceStep(prev => prev + 1);
      }
   };

   const handleIncreaseSubmit = () => {
      const putBalance = async () => {
         const body = {
            Account: cardData.Account,
            Paid: increaseValue
         };
         const url = 'administration/balance';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, body);
         if (json) {
            if (json.result === 'ok') {
               setNowDate(getCurrentDate());
               setNowTime(getCurrentTime());
               handleNextStep('increase');
               handleRefresh();
               setTimeout(() => handleNextStep('increase'), 1500);
            }
         }
      };
      putBalance();
   };

   const handleReduceSubmit = () => {
      const putBalance = async () => {
         const body = {
            Account: cardData.Account,
            Paid: -parseFloat(reduceValue)
         };
         const url = 'administration/balance';
         const token = localStorage.getItem('token');
         const json = await apiPut(url, token, body);
         if (json) {
            if (json.result === 'ok') {
               setNowDate(getCurrentDate());
               setNowTime(getCurrentTime());
               handleNextStep('reduce');
               handleRefresh();
               setTimeout(() => handleNextStep('reduce'), 1500);
            }
         }
      };
      putBalance();
   };

   const handleFinish = (type: string) => {
      if (type === 'increase') {
         setIncreaseStep(0);
         setIncreaseValue('');
      } else {
         setReduceStep(0);
         setReduceValue('');
      }
   };

   return (
      <Box component={Paper} sx={{ width: '100%', height: '79vh', typography: 'body1' }} >
         <TabContext value={value}>
            <Box sx={{ borderBottom: 1, borderColor: 'divider' }} >
               <TabList onChange={handleChange} >
               <Tab label="卡片加值" value="1" />
               <Tab label="卡片出金" value="2" />
               <Tab label="卡片記錄" value="3" />
               </TabList>
            </Box>
            {/*-----加值頁面-----*/}
            <TabPanel value="1" sx={{ pb:0 }} >
               <Box
                  component={Paper}
                  elevation={5}
                  sx={{
                     width: '100%',
                     borderRadius: '20px',
                     mb: 2,
                     bgcolor: theme.palette.mode === 'dark' ? 'darkcolor.green' : 'lightcolor.green'
                  }}
               >
                  <Box sx={{ width: '100%' }} >
                     <Typography variant="h6" p={3} >
                        卡片資訊
                     </Typography>
                     <Typography variant="h3" textAlign={'center'} >
                        {cardData.Balance}$
                     </Typography>
                     <Typography variant="h6" pt={3} pr={3} textAlign={'right'} >
                        ID:{cardData.CardId}
                     </Typography>
                     <Typography variant="h6" px={3} pb={3} textAlign={'right'} >
                        持卡人姓名:{cardData.Name}
                     </Typography>
                  </Box>
               </Box>
               {increaseStep === 0 &&
                  <>
                     <Box component={Paper} elevation={5} width={'100%'} mb={2} borderRadius={'20px'} >
                        <InputBase
                           fullWidth
                           type="number"
                           name="increase"
                           sx={{ height: 80, fontSize: 35, textAlign: 'center' }}
                           placeholder="輸入加值金額"
                           inputProps={{ style: { textAlign: 'center' } }}
                           value={increaseValue}
                           onChange={(e) => handleInputChange(e.target.value, e.target.name)}
                           onClick={() => {
                              if (openKeyboard) {
                                 handleInputChange(inputValue, 'increase')
                              }
                           }}
                        />
                     </Box>
                     <Stack direction="row" spacing={1} alignItems={'center'} justifyContent={'center'} mb={2} >
                        <Typography>常用金額輸入</Typography>
                        <Chip label="100" variant="outlined" onClick={() => handleQuickChangeIncreaseValue('100')} />
                        <Chip label="500" variant="outlined" onClick={() => handleQuickChangeIncreaseValue('500')} />
                        <Chip label="1000" variant="outlined" onClick={() => handleQuickChangeIncreaseValue('1000')} />
                        <Chip label="2000" variant="outlined" onClick={() => handleQuickChangeIncreaseValue('2000')} />
                        <Chip label="3000" variant="outlined" onClick={() => handleQuickChangeIncreaseValue('3000')} />
                        <Chip label="4000" variant="outlined" onClick={() => handleQuickChangeIncreaseValue('4000')} />
                        <Chip label="5000" variant="outlined" onClick={() => handleQuickChangeIncreaseValue('5000')} />
                        <Chip label="10000" variant="outlined" onClick={() => handleQuickChangeIncreaseValue('10000')} />
                     </Stack>
                     <Button
                        variant="contained"
                        fullWidth
                        color="success"
                        sx={{
                           borderRadius: '20px',
                           display: increaseValue ? 'block' : 'none',
                           height: 50,
                           fontSize: 25,
                        }}
                        onClick={() => handleNextStep('increase')}
                     >
                        加值
                     </Button>
                  </>
               }
               {increaseStep === 1 &&
                  <>
                     <Stack direction={'row'} spacing={3} py={15} justifyContent={'center'} >
                        <Typography variant="h4" >確認交易金額:</Typography>
                        <Typography variant="h4" >{increaseValue}</Typography>
                        <Typography variant="h4" >元</Typography>
                     </Stack>
                     <Stack direction={'row'} spacing={2} >
                        <Button variant="contained" fullWidth color="error" onClick={() => setIncreaseStep(0)} >
                           返回
                        </Button>
                        <Button variant="contained" fullWidth color="success" onClick={handleIncreaseSubmit} >
                           確認
                        </Button>
                     </Stack>
                  </>
               }
               {increaseStep === 2 &&
                  <Box display={'flex'} justifyContent={'center'} pt={15} pb={10} >
                     <CheckAnimation />
                  </Box>
               }
               {increaseStep === 3 &&
                  <>
                     <Typography variant="h5" textAlign={'center'} pb={2} >交易明細</Typography>
                     <Divider />
                     <Stack direction={'row'} spacing={2} justifyContent={'center'} pt={4} >
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易日期: {nowDate}</Typography>
                        </Box>
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易時間: {nowTime}</Typography>
                        </Box>
                     </Stack>
                     <Stack direction={'row'} spacing={2} justifyContent={'center'} pt={2} >
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易卡號: {cardData.CardId}</Typography>
                        </Box>
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易內容: 加值</Typography>
                        </Box>
                     </Stack>
                     <Stack direction={'row'} spacing={2} justifyContent={'center'} pt={2} >
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易金額: {increaseValue}</Typography>
                        </Box>
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >卡片餘額: {cardData.Balance}</Typography>
                        </Box>
                     </Stack>
                     <Stack direction={'row'} spacing={2} justifyContent={'center'} pt={2} >
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易人姓名: {cardData.Name}</Typography>
                        </Box>
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >操作人員帳號: {localStorage.getItem('userName')}</Typography>
                        </Box>
                     </Stack>
                     <Box width={'100%'} display={'flex'} justifyContent={'center'} pt={4} >
                        <Button
                           variant="contained"
                           color="success"
                           sx={{ width: 620 }}
                           onClick={() => handleFinish('increase')}
                        >
                           完成
                        </Button>
                     </Box>
                  </>
               }
            </TabPanel>
            {/*-----出金頁面-----*/}
            <TabPanel value="2" sx={{ pb:0 }} >
               <Box
                  component={Paper}
                  elevation={5}
                  sx={{
                     width: '100%',
                     borderRadius: '20px',
                     mb: 2,
                     bgcolor: theme.palette.mode === 'dark' ? 'darkcolor.red' : 'lightcolor.red'
                  }}
               >
                  <Box sx={{ width: '100%' }} >
                     <Typography variant="h6" p={3} >
                        卡片資訊
                     </Typography>
                     <Typography variant="h3" textAlign={'center'} >
                        {cardData.Balance}$
                     </Typography>
                     <Typography variant="h6" pt={3} pr={3} textAlign={'right'} >
                        ID:{cardData.CardId}
                     </Typography>
                     <Typography variant="h6" px={3} pb={3} textAlign={'right'} >
                        持卡人姓名:{cardData.Name}
                     </Typography>
                  </Box>
               </Box>
               {reduceStep === 0 &&
                  <>
                     <Box component={Paper} elevation={5} width={'100%'} mb={2} borderRadius={'20px'} >
                        <InputBase
                           fullWidth
                           type="number"
                           name="reduce"
                           sx={{ height: 80, fontSize: 35, textAlign: 'center' }}
                           placeholder="輸入出金金額"
                           inputProps={{ style: { textAlign: 'center' } }}
                           value={reduceValue}
                           onChange={(e) => handleInputChange(e.target.value, e.target.name)}
                           onClick={() => {
                              if (openKeyboard) {
                                 handleInputChange(inputValue, 'reduce')
                              }
                           }}
                        />
                     </Box>
                     <Button
                        variant="contained"
                        fullWidth
                        color="error"
                        sx={{
                           borderRadius: '20px',
                           display: reduceValue ? 'block' : 'none',
                           height: 50,
                           fontSize: 25,
                        }}
                        onClick={() => handleNextStep('reduce')}
                     >
                        出金
                     </Button>
                  </>
               }
               {reduceStep === 1 &&
                  <>
                     <Stack direction={'row'} spacing={3} py={15} justifyContent={'center'} >
                        <Typography variant="h4" >確認交易金額:</Typography>
                        <Typography variant="h4" >{reduceValue}</Typography>
                        <Typography variant="h4" >元</Typography>
                     </Stack>
                     <Stack direction={'row'} spacing={2} >
                        <Button variant="contained" fullWidth color="error" onClick={() => setReduceStep(0)} >
                           返回
                        </Button>
                        <Button variant="contained" fullWidth color="success" onClick={handleReduceSubmit} >
                           確認
                        </Button>
                     </Stack>
                  </>
               }
               {reduceStep === 2 &&
                  <Box display={'flex'} justifyContent={'center'} pt={15} pb={10} >
                     <CheckAnimation />
                  </Box>
               }
               {reduceStep === 3 &&
                  <>
                     <Typography variant="h5" textAlign={'center'} pb={2} >交易明細</Typography>
                     <Divider />
                     <Stack direction={'row'} spacing={2} justifyContent={'center'} pt={2} >
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易日期: {nowDate}</Typography>
                        </Box>
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易時間: {nowTime}</Typography>
                        </Box>
                     </Stack>
                     <Stack direction={'row'} spacing={2} justifyContent={'center'} pt={2} >
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易卡號: {cardData.CardId}</Typography>
                        </Box>
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易內容: 出金</Typography>
                        </Box>
                     </Stack>
                     <Stack direction={'row'} spacing={2} justifyContent={'center'} pt={2} >
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易金額: {reduceValue}</Typography>
                        </Box>
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >卡片餘額: {cardData.Balance}</Typography>
                        </Box>
                     </Stack>
                     <Stack direction={'row'} spacing={2} justifyContent={'center'} pt={2} >
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >交易人姓名: {cardData.Name}</Typography>
                        </Box>
                        <Box border={1} borderColor={'divider'} width={300}>
                           <Typography textAlign={'center'} variant="h6" >操作人員帳號: {localStorage.getItem('userName')}</Typography>
                        </Box>
                     </Stack>
                     <Box width={'100%'} display={'flex'} justifyContent={'center'} pt={4} >
                        <Button
                           variant="contained"
                           color="success"
                           sx={{ width: 620 }}
                           onClick={() => handleFinish('reduce')}
                        >
                           完成
                        </Button>
                     </Box>
                  </>
               }
            </TabPanel>
            {/*-----卡片記錄頁-----*/}
            <TabPanel value="3" sx={{ pb:0 }} >
               <CardPageHistory cardData={cardData} />
            </TabPanel>
            {/*-----返回按鈕-----*/}
            <Box sx={{ color: 'darkbutton.main', px: 3 }} >
               <Button onClick={() => handleBackToHome()} startIcon={<ReplyIcon />} >
                  返回卡片讀取頁
               </Button>
            </Box>
         </TabContext>
      </Box>
   );
};
