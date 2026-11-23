import React, { useEffect, useState } from "react";
import {
   Box, Card, CardContent, TextField, Typography, FormControl,
   FormLabel, RadioGroup, FormControlLabel, Radio, Stack, Grid, Button
} from "@mui/material";
import { UserData } from "../../interfaces";
import { apiGet } from "../../public_functions/ApiFunctions";
import CheckAnimation from "../../public_components/CheckAnimation";
import CreditCardIcon from '@mui/icons-material/CreditCard';
import CardPageInfo from "./card_page_components/CardPageInfo";
import { useKeyboard } from "../../public_components/KeyBoardContext";

const cardWidth = 550;
const cardHeight = 160;

const IdToLabel: Record<string, string> = {
   CardId: '卡片ID',
   Account: '帳號',
   Phone: '電話'
}

interface CardData {
   Name: string;
   CardId: string;
   Balance: number;
   Account: string;
}
export default function CardPage() {
   const [userDataList, setUserDataList] = useState<UserData[] | undefined>(undefined);
   const [filterValue, setFilterValue] = useState<string>('CardId');
   const [cardData, setCardData] = useState<CardData | undefined>(undefined);
   const [searchText, setSearchText] = useState<string>('');
   const [searchTextError, setSearchTextError] = useState<boolean>(false);
   const [showCheck, setShowCheck] = useState<boolean>(false);
   const [twigger, setTwigger] = useState<number>(0);
   const { openKeyboard, inputValue } = useKeyboard();

   ///初始設定
   useEffect(() => {
      const getUserList = async () => {
         const url = 'administration/user';
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         if (json) {
            setUserDataList(json);
         }
      };
      getUserList();
   }, [twigger]);

   useEffect(() => {
      if (cardData && userDataList) {
         const user = userDataList.filter(item => item.CardId === cardData.CardId);
         setCardData({
            Name: user[0].Name,
            CardId: user[0].CardId,
            Balance: user[0].Balance,
            Account: user[0].Account,
         })
      }
   }, [userDataList]);

   useEffect(() => {
      if (userDataList) {
         if (filterValue === 'CardId') {
            if (searchText !== '') {
               const user = userDataList.filter(item => item.CardId === searchText);
               if (user.length === 1) {
                  setShowCheck(true);
                  setTimeout(() =>
                     setCardData({
                        Name: user[0].Name,
                        CardId: user[0].CardId,
                        Balance: user[0].Balance,
                        Account: user[0].Account,
                     }), 1300
                  );
               } else {
                  setSearchTextError(true);
               }
            }
         }
      }
   }, [searchText]);

   const handleRefresh = () => {
      setTwigger(prev => prev + 1);
   };

   const handleChangeFileterValue = (e: React.ChangeEvent<HTMLInputElement>) => {
      setFilterValue(e.target.value);
      setSearchText('');
      setSearchTextError(false);
   };

   const handleChangeSearchText = (value: string) => {
      setSearchText(value);
      if (value === '') {
         setSearchTextError(false);
      }
   };

   const handleSearchEnter = (key: string) => {
      if (userDataList) {
         if (key === 'Enter') {
            if (filterValue === 'Account' || filterValue === 'Phone') {
               const user = userDataList.filter(
                  item => item.Account === searchText || item.Phone === searchText
               );
               if (user.length === 1) {
                  setShowCheck(true);
                  setTimeout(() =>
                     setCardData({
                        Name: user[0].Name,
                        CardId: user[0].CardId,
                        Balance: user[0].Balance,
                        Account: user[0].Account
                     }), 1300
                  )

               } else {
                  setSearchTextError(true);
               }
            }
         }
      }
   };

   const handleBackToHome = () => {
      setCardData(undefined);
      setShowCheck(false);
      setSearchText('');
      setSearchTextError(false);
   };

   return (
      <Box display={'flex'} justifyContent={'center'} height={'79vh'} >
         <div style={{ width: '100%', height: '100%' }} >
            {cardData ?
               <CardPageInfo
                  cardData={cardData}
                  handleBackToHome={handleBackToHome}
                  handleRefresh={handleRefresh}
               />
               :
               <Stack
                  width={'100%'}
                  height={'80%'}
                  direction={'column'}
                  alignItems={'center'}
                  justifyContent={'center'}
                  spacing={3}
               >
                  <Box display={showCheck ? 'none' : 'flex'} alignItems={'center'} >
                     <CreditCardIcon fontSize="small" />
                     <Typography fontSize={18} >卡片查詢</Typography>
                  </Box>
                  <Card
                     sx={{
                        width: cardWidth,
                        height: cardHeight,
                        borderRadius: '15px',
                        bgcolor: 'darkbutton.main',
                        boxShadow: 10,
                        display: showCheck ? 'none' : 'block',
                     }}
                  >
                     <CardContent sx={{ ml: 3, mr: 2, pt: 8, display: 'flex' }} >
                        <TextField
                           autoFocus
                           fullWidth
                           autoComplete="off"
                           variant="standard"
                           value={searchText}
                           onChange={(e) => handleChangeSearchText(e.target.value)}
                           onClick={() => {
                              if (openKeyboard) {
                                 handleChangeSearchText(inputValue)
                              }
                           }}
                           onKeyDown={(e) => handleSearchEnter(e.key)}
                           helperText={
                              searchTextError ?
                                 '查無此號' : ''
                           }
                           placeholder={IdToLabel[filterValue]}
                        />
                        {
                           (filterValue === 'Account' || filterValue === 'Phone') &&
                           <Button onClick={() => handleSearchEnter('Enter')} sx={{ ml: 1 }} variant="outlined">輸入</Button>
                        }
                     </CardContent>
                  </Card>
                  <FormControl sx={{ display: showCheck ? 'none' : 'block' }} >
                     <FormLabel>卡片查詢項目</FormLabel>
                     <RadioGroup
                        row
                        value={filterValue}
                        onChange={handleChangeFileterValue}
                     >
                        <FormControlLabel value="CardId" control={<Radio />} label="卡片ID" />
                        <FormControlLabel value="Account" control={<Radio />} label="帳號" />
                        <FormControlLabel value="Phone" control={<Radio />} label="電話號碼" />
                     </RadioGroup>
                  </FormControl>
                  {showCheck ?
                     <CheckAnimation /> : <></>
                  }
               </Stack>
            }
         </div>
      </Box>
   );
};