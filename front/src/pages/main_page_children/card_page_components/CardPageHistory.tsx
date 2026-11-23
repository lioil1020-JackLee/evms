import { Box, Paper, Accordion, AccordionSummary, Typography, AccordionDetails,
List, InputBase, IconButton, Divider, Stack } from "@mui/material";
import { useEffect, useState } from "react";
import { apiGet } from "../../../public_functions/ApiFunctions";
import { AuditLog } from "../../../interfaces";
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { formatToTaiwanTime } from "../../../public_functions/FormatToTaiwanTime";
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import SearchIcon from '@mui/icons-material/Search';
import FilterListOutlinedIcon from '@mui/icons-material/FilterListOutlined';
import CardPageHistoryFilterMenu from "./CardPageHistoryFilterMenu";
import { useKeyboard } from "../../../public_components/KeyBoardContext";

interface CardPageHistoryProps {
   cardData: {
      Name: string;
      CardId: string;
      Balance: number;
      Account: string;
   };
}

const searchHelpText: { [key: string]: string } = {
   LastUpdate: '時間搜尋',
   Paid: '加值金額搜尋',
};

export default function CardPageHistory ({ cardData }:CardPageHistoryProps) {
   const [historyData, setHistoryData] = useState<AuditLog[] | undefined>(undefined);
   const [searchLabel, setSearchLabel] = useState<string>('');
   const [filterType, setFilterType] = useState<string>('LastUpdate');
   const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
   const menuOpen = Boolean(menuAnchorEl);
   const { openKeyboard, inputValue } = useKeyboard();

   useEffect(() => {
      const getCardLog = async () => {
         const url = 'administration/auditLog?q=Account&like='+cardData.Account;
         const token = localStorage.getItem('token');
         const json = await apiGet(url, token);
         if (json) {
            setHistoryData(json);
         }
      };

      if (cardData.CardId) {
         getCardLog();
      }
   },[cardData]);

   const handleSearchLabelChange = (value: string) => {
      setSearchLabel(value);
   };

   const handleCleanSearchLabel = () => {
      setSearchLabel('');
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

   const havePaidData = historyData ? historyData.filter(item => item.Paid !== null).reverse() : []

   const showingData = filterType === 'LastUpdate' ?
   havePaidData.filter(item => formatToTaiwanTime(item.LastUpdate).includes(searchLabel)):
   havePaidData.filter(item => searchLabel ? item.Paid?.toString() === searchLabel : item);

   return (
      <Box
         component={Paper}
         sx={{
            width: '100%',
         }}
      >
         <Divider />
         <Paper
            sx={{
               display: 'flex',
               alignItems: 'center',
               width: '100%',
               height: 60,
               borderBottom: 1,
               borderColor: 'divider'
            }}
         >
            <IconButton color="primary" sx={{ p: '10px' }} onClick={handleOpenFilterMenu}>
               <FilterListOutlinedIcon />
            </IconButton>
            <Divider sx={{ height: 28, m: 0.5 }} orientation="vertical" />
            <IconButton type="submit" sx={{ p: '10px' }} >
               <SearchIcon />
            </IconButton>
            <InputBase
               sx={{ ml: 2, flex: 1 }}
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
         </Paper>
         <CardPageHistoryFilterMenu
            anchorEl={menuAnchorEl}
            open={menuOpen}
            filterType={filterType}
            handleClose={handleMenuClose}
            handleRadioChange={handleRadioChange}
         />
         <List
            sx={{
               bgcolor: 'darkbutton.dark',
               mb: 2,
               height: '56vh',
               overflow: 'auto',
               zIndex: 1,
            }}
            disablePadding
         >
            {showingData.map((item) => (
               <Accordion key={item.LastUpdate} >
                  <AccordionSummary
                     expandIcon={<ExpandMoreIcon />}
                  >
                     <Typography>{formatToTaiwanTime(item.LastUpdate)}</Typography>
                     <Typography pl={2} color={item.Paid ? item.Paid > 0 ? 'success.main' : 'error.main': ''} >
                           {item.Paid}
                     </Typography>
                  </AccordionSummary>
                  <AccordionDetails>
                     <Stack direction="row" >
                        <Typography color="darkbutton.light" >
                           操作員帳號:
                        </Typography>
                        <Typography>
                           {item.AdminAC}
                        </Typography>
                     </Stack>
                     <Stack direction="row" >
                        <Typography color="darkbutton.light" >
                           加值金額:
                        </Typography>
                        <Typography color={item.Paid ? item.Paid > 0 ? 'success.main' : 'error.main': ''} >
                           {item.Paid}
                        </Typography>
                     </Stack>
                     <Stack direction="row" >
                        <Typography color="darkbutton.light" >
                           加值後卡片餘額:
                        </Typography>
                        <Typography>
                           {item.Balance}
                        </Typography>
                     </Stack>
                  </AccordionDetails>
               </Accordion>
            ))}
         </List>
      </Box>
   );
};
